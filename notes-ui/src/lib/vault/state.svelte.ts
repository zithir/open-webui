import { openDB } from 'idb';
import { VaultFs, dirName, openOpfsVault, pickDiskFolder, type VaultKind, type VaultNode } from '$ui/vault/fs';

const LS_WIDTH = 'notes-ui.paneWidth';
const LS_COLLAPSED = 'notes-ui.paneCollapsed';
const LS_OPEN = 'notes-ui.openFilePath';
const DB_NAME = 'notes-ui-vault';
const HANDLE_KEY = 'fsRoot';

export const TRUNCATION_LIMIT = 50_000;
const INDEX_CAP = 2000;

/**
 * Vault state as Svelte 5 runes (class instance in a .svelte.ts module).
 * All reads/writes go through fine-grained reactive state — no store indirection.
 */
class VaultState {
	connected = $state(false);
	needsGrant = $state(false);
	kind = $state<VaultKind | null>(null);
	name = $state('');

	index = $state<string[]>([]);
	indexStatus = $state<'idle' | 'building' | 'done' | 'capped'>('idle');

	openFilePath = $state<string | null>(null);
	openContent = $state('');
	buffer = $state('');

	paneWidth = $state(Number(localStorage.getItem(LS_WIDTH)) || 400);
	paneCollapsed = $state(localStorage.getItem(LS_COLLAPSED) === 'true');

	/** Bumped after every fs mutation; the explorer reacts to this. */
	version = $state(0);

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	fs: InstanceType<typeof VaultFs> | null = $state(null);
	#dbPromise: Promise<Awaited<ReturnType<typeof openDB>>> | null = null;

	get dirty(): boolean {
		return this.buffer !== this.openContent;
	}

	constructor() {
		$effect.root(() => {
			$effect(() => {
				localStorage.setItem(LS_WIDTH, String(Math.round(this.paneWidth)));
			});
			$effect(() => {
				localStorage.setItem(LS_COLLAPSED, String(this.paneCollapsed));
			});
			$effect(() => {
				if (this.openFilePath) localStorage.setItem(LS_OPEN, this.openFilePath);
				else localStorage.removeItem(LS_OPEN);
			});
		});
	}

	private async #db(): Promise<Awaited<ReturnType<typeof openDB>>> {
		if (!this.#dbPromise) {
			this.#dbPromise = openDB(DB_NAME, 1, {
				upgrade(database) {
					database.createObjectStore('handles');
				}
			});
		}
		return this.#dbPromise;
	}

	async queryPermission(): Promise<PermissionState> {
		return this.fs?.queryPermission?.() ?? 'granted';
	}

	/* ---------------- connect / restore ---------------- */

	async connectDisk(): Promise<boolean> {
		const instance = await pickDiskFolder();
		if (!instance) return false;
		this.#adopt(instance);
		await this.#persistHandle(instance);
		await this.refreshIndex();
		return true;
	}

	async connectOpfs(): Promise<boolean> {
		this.#adopt(await openOpfsVault());
		localStorage.setItem('notes-ui.opfsConnected', 'true');
		await this.refreshIndex();
		return true;
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	#adopt(instance: InstanceType<typeof VaultFs>) {
		this.fs = instance;
		this.connected = true;
		this.needsGrant = false;
		this.kind = instance.kind;
		this.name = instance.name;
		this.version += 1;
	}

	async #persistHandle(instance: InstanceType<typeof VaultFs>): Promise<void> {
		if (instance.kind !== 'fs-access') return;
		try {
			const store = await this.#db();
			await store.put('handles', (instance as unknown as { root: unknown }).root, HANDLE_KEY);
		} catch {
			// best effort
		}
	}

	async restoreVault(): Promise<boolean> {
		try {
			const store = await this.#db();
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			const handle = (await store.get('handles', HANDLE_KEY)) as any;
			if (!handle) return false;
			const state = handle.queryPermission
				? await handle.queryPermission({ mode: 'readwrite' })
				: 'granted';
			if (state === 'granted') {
				this.#adopt(new VaultFs(handle, 'fs-access'));
				await this.refreshIndex();
				return true;
			}
			this.needsGrant = true;
			return false;
		} catch {
			return false;
		}
	}

	async grantVault(): Promise<boolean> {
		try {
			const store = await this.#db();
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			const handle = (await store.get('handles', HANDLE_KEY)) as any;
			if (!handle?.requestPermission) return false;
			const state = await handle.requestPermission({ mode: 'readwrite' });
			if (state !== 'granted') return false;
			this.#adopt(new VaultFs(handle, 'fs-access'));
			await this.refreshIndex();
			return true;
		} catch {
			return false;
		}
	}

	async disconnect(): Promise<void> {
		this.fs = null;
		this.connected = false;
		this.needsGrant = false;
		this.kind = null;
		this.name = '';
		this.index = [];
		this.openFilePath = null;
		this.openContent = '';
		this.buffer = '';
		localStorage.removeItem('notes-ui.opfsConnected');
		try {
			const store = await this.#db();
			await store.delete('handles', HANDLE_KEY);
		} catch {
			// ignore
		}
	}

	restoreOpenFile(): void {
		const path = localStorage.getItem(LS_OPEN);
		if (path && this.fs) this.openFileInEditor(path);
	}

	/* ---------------- index ---------------- */

	async refreshIndex(): Promise<void> {
		if (!this.fs) return;
		this.indexStatus = 'building';
		const paths: string[] = [];
		let capped = false;

		const walk = async (dirPath: string): Promise<void> => {
			if (capped) return;
			let entries: VaultNode[];
			try {
				entries = await this.fs!.list(dirPath);
			} catch {
				return;
			}
			for (const entry of entries) {
				if (paths.length >= INDEX_CAP) {
					capped = true;
					return;
				}
				if (entry.kind === 'directory') {
					await walk(entry.path);
				} else {
					paths.push(entry.path);
				}
			}
		};

		await walk('');
		this.index = paths;
		this.indexStatus = capped ? 'capped' : 'done';
	}

	/* ---------------- editor ---------------- */

	async openFileInEditor(path: string): Promise<void> {
		if (!this.fs) return;
		try {
			const content = await this.fs.readFile(path);
			this.openFilePath = path;
			this.openContent = content;
			this.buffer = content;
		} catch (err) {
			console.error('[notes-ui] open failed', err);
		}
	}

	closeFile(): void {
		this.openFilePath = null;
		this.openContent = '';
		this.buffer = '';
		localStorage.removeItem(LS_OPEN);
	}

	async saveOpenFile(): Promise<boolean> {
		if (!this.openFilePath || !this.fs) return false;
		await this.fs.writeFile(this.openFilePath, this.buffer);
		this.openContent = this.buffer;
		this.version += 1;
		return true;
	}

	setBuffer(content: string): void {
		this.buffer = content;
	}

	/* ---------------- file operations ---------------- */

	async newFile(dirPath: string, name: string): Promise<void> {
		if (!this.fs) return;
		await this.fs.createFile(dirPath, name);
		await this.#afterMutation();
	}

	async newDirectory(dirPath: string, name: string): Promise<void> {
		if (!this.fs) return;
		await this.fs.createDirectory(dirPath, name);
		await this.#afterMutation();
	}

	async removeNode(path: string): Promise<void> {
		if (!this.fs) return;
		await this.fs.delete(path);
		if (this.openFilePath === path || this.openFilePath?.startsWith(path + '/')) {
			this.closeFile();
		}
		await this.#afterMutation();
	}

	async copyNode(srcPath: string, destDir: string): Promise<void> {
		if (!this.fs) return;
		await this.fs.copy(srcPath, destDir);
		await this.#afterMutation();
	}

	async moveNode(srcPath: string, destDir: string): Promise<void> {
		if (!this.fs) return;
		await this.fs.move(srcPath, destDir);
		if (this.openFilePath === srcPath || this.openFilePath?.startsWith(srcPath + '/')) {
			this.closeFile();
		}
		await this.#afterMutation();
	}

	async renameNode(path: string, newName: string): Promise<void> {
		if (!this.fs) return;
		await this.fs.rename(path, newName);
		const oldPath = this.openFilePath;
		if (oldPath) {
			if (oldPath === path) {
				this.openFilePath = [dirName(path), newName].filter(Boolean).join('/');
			} else if (oldPath.startsWith(path + '/')) {
				const rest = oldPath.slice(path.length + 1);
				const prefix = dirName(path) ? `${dirName(path)}/` : '';
				this.openFilePath = `${prefix}${newName}/${rest}`;
			}
		}
		await this.#afterMutation();
	}

	async #afterMutation(): Promise<void> {
		this.version += 1;
		await this.refreshIndex();
	}

	/* ---------------- live context read ---------------- */

	async readForContext(path: string): Promise<string> {
		if (path === this.openFilePath && this.buffer !== this.openContent) {
			return this.buffer;
		}
		if (!this.fs) throw 'Vault not connected';
		return this.fs.readFile(path);
	}
}

export const vault = new VaultState();
