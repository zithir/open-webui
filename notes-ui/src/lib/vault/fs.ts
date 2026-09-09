/**
 * Vault file-system layer.
 *
 * Two adapters behind one interface:
 * - FileSystemAccessAdapter: a real folder on disk (Chromium, showDirectoryPicker)
 * - OpfsAdapter: browser-internal storage (any browser; also the automated-test vehicle)
 *
 * Both expose the same handle API (FileSystemDirectoryHandle), so one generic
 * implementation serves both; they only differ in how the root handle is obtained.
 */

export type VaultKind = 'fs-access' | 'opfs';

export interface FileHandleLike {
	kind: 'file';
	name: string;
	getFile(): Promise<File>;
	createWritable(options?: { keepExistingData?: boolean }): Promise<{
		write(data: string | BufferSource | Blob): Promise<void>;
		close(): Promise<void>;
	}>;
}

export interface DirHandleLike {
	kind: 'directory';
	name: string;
	getFileHandle(name: string, options?: { create?: boolean }): Promise<FileHandleLike>;
	getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<DirHandleLike>;
	removeEntry(name: string, options?: { recursive?: boolean }): Promise<void>;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	values(): AsyncIterableIterator<any>;
	queryPermission?(options: { mode: 'read' | 'readwrite' }): Promise<PermissionState>;
	requestPermission?(options: { mode: 'read' | 'readwrite' }): Promise<PermissionState>;
}

export type VaultNode = {
	kind: 'file' | 'directory';
	name: string;
	/** Relative, '/'-separated path from the vault root ('' = root) */
	path: string;
};

export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export function shouldSkipDir(name: string): boolean {
	return name.startsWith('.') || name === 'node_modules';
}

export function isTextFileName(name: string): boolean {
	const ext = name.split('.').pop()?.toLowerCase() ?? '';
	return [
		'md',
		'txt',
		'json',
		'csv',
		'log',
		'yaml',
		'yml',
		'toml',
		'ini',
		'cfg',
		'conf',
		'html',
		'css',
		'js',
		'jsx',
		'ts',
		'tsx',
		'py',
		'sh',
		'sql',
		'xml',
		'svg',
		'tex',
		'rst',
		'adoc'
	].includes(ext);
}

function segmentsOf(path: string): string[] {
	return path ? path.split('/') : [];
}

export function baseName(path: string): string {
	const segments = segmentsOf(path);
	return segments.at(-1) ?? path;
}

export function dirName(path: string): string {
	const segments = segmentsOf(path);
	segments.pop();
	return segments.join('/');
}

export function joinPath(dir: string, name: string): string {
	return dir ? `${dir}/${name}` : name;
}

export class VaultFs {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	constructor(private root: any, public readonly kind: VaultKind) {}

	get name(): string {
		return this.root.name;
	}

	async queryPermission(): Promise<PermissionState> {
		return this.root.queryPermission ? await this.root.queryPermission({ mode: 'readwrite' }) : 'granted';
	}

	async requestPermission(): Promise<PermissionState> {
		return this.root.requestPermission ? await this.root.requestPermission({ mode: 'readwrite' }) : 'granted';
	}

	private async dirFor(segments: string[], create = false): Promise<any> {
		let current = this.root;
		for (const segment of segments) {
			current = await current.getDirectoryHandle(segment, { create });
		}
		return current;
	}

	async list(dirPath: string): Promise<VaultNode[]> {
		const dir = await this.dirFor(segmentsOf(dirPath));
		const nodes: VaultNode[] = [];
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		for await (const entry of dir.values() as any) {
			if (entry.kind === 'directory' && shouldSkipDir(entry.name)) continue;
			nodes.push({
				kind: entry.kind as 'file' | 'directory',
				name: entry.name,
				path: dirPath ? `${dirPath}/${entry.name}` : entry.name
			});
		}
		nodes.sort((a, b) => {
			if (a.kind !== b.kind) return a.kind === 'directory' ? -1 : 1;
			return a.name.localeCompare(b.name);
		});
		return nodes;
	}

	async readFile(path: string): Promise<string> {
		const dir = await this.dirFor(segmentsOf(dirName(path)));
		const file = await dir.getFileHandle(baseName(path));
		const blob = await file.getFile();
		if (blob.size > MAX_FILE_BYTES) {
			throw `File too large to open (${Math.round(blob.size / 1024 / 1024)} MB)`;
		}
		return blob.text();
	}

	/** Byte size of a file, or null when it is missing/inaccessible (cheap stat, no content read). */
	async statSize(path: string): Promise<number | null> {
		try {
			const dir = await this.dirFor(segmentsOf(dirName(path)));
			const file = await dir.getFileHandle(baseName(path));
			const blob = await file.getFile();
			return blob.size;
		} catch {
			return null;
		}
	}

	async writeFile(path: string, content: string): Promise<void> {
		const dir = await this.dirFor(segmentsOf(dirName(path)));
		const file = await dir.getFileHandle(baseName(path), { create: true });
		const stream = await file.createWritable();
		await stream.write(content);
		await stream.close();
	}

	async createFile(dirPath: string, name: string, content = ''): Promise<void> {
		const dir = await this.dirFor(segmentsOf(dirPath));
		const file = await dir.getFileHandle(name, { create: true });
		const stream = await file.createWritable();
		await stream.write(content);
		await stream.close();
	}

	async createDirectory(dirPath: string, name: string): Promise<void> {
		const dir = await this.dirFor(segmentsOf(dirPath));
		await dir.getDirectoryHandle(name, { create: true });
	}

	async delete(path: string): Promise<void> {
		const dir = await this.dirFor(segmentsOf(dirName(path)));
		await dir.removeEntry(baseName(path), { recursive: true });
	}

	async copy(srcPath: string, destDirPath: string): Promise<void> {
		await this.copyTo(srcPath, joinPath(destDirPath, baseName(srcPath)));
	}

	/** Copy to an explicit full destination path (used for duplicates + collisions). */
	async copyTo(srcPath: string, destPath: string): Promise<void> {
		const kind = await this.kindOf(srcPath);
		if (kind === 'file') {
			const content = await this.readFile(srcPath);
			await this.writeFile(destPath, content);
		} else {
			await this.copyDirInto(srcPath, destPath);
		}
	}

	private async copyDirInto(srcPath: string, destPath: string): Promise<void> {
		await this.createDirectory(dirName(destPath), baseName(destPath));
		const entries = await this.list(srcPath);
		for (const entry of entries) {
			if (entry.kind === 'file') {
				const content = await this.readFile(entry.path);
				await this.writeFile(joinPath(destPath, entry.name), content);
			} else {
				await this.copyDirInto(entry.path, joinPath(destPath, entry.name));
			}
		}
	}

	async move(srcPath: string, destDirPath: string): Promise<void> {
		// No native move for disk handles — copy + delete
		await this.copy(srcPath, destDirPath);
		await this.delete(srcPath);
	}

	async rename(path: string, newName: string): Promise<void> {
		const dir = await this.dirFor(segmentsOf(dirName(path)));
		const kind = await this.kindOf(path);
		if (kind === 'file') {
			const content = await this.readFile(path);
			const file = await dir.getFileHandle(newName, { create: true });
			const stream = await file.createWritable();
			await stream.write(content);
			await stream.close();
			await dir.removeEntry(baseName(path));
		} else {
			await this.copyDirInto(path, joinPath(dirName(path), newName));
			await dir.removeEntry(baseName(path), { recursive: true });
		}
	}

	async kindOf(path: string): Promise<'file' | 'directory'> {
		try {
			const dir = await this.dirFor(segmentsOf(dirName(path)));
			await dir.getFileHandle(baseName(path));
			return 'file';
		} catch {
			return 'directory';
		}
	}
}

/** Pick a real folder on disk (Chromium only). */
export async function pickDiskFolder(): Promise<VaultFs | null> {
	const picker = (window as unknown as Record<string, unknown>)['showDirectoryPicker'] as
		| ((options: { mode: string }) => Promise<any>)
		| undefined;
	if (!picker) return null;
	const handle = await picker({ mode: 'readwrite' });
	return new VaultFs(handle, 'fs-access');
}

export async function openOpfsVault(subdir = 'notes-ui-vault'): Promise<VaultFs> {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const opfsRoot = (await navigator.storage.getDirectory()) as any;
	const dir = await opfsRoot.getDirectoryHandle(subdir, { create: true });
	return new VaultFs(dir, 'opfs');
}
