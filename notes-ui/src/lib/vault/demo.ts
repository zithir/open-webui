import { vault } from '$ui/vault/state.svelte';
import { dirName } from '$ui/vault/fs';

/**
 * Development/testing helper: populate the connected (OPFS) vault with files.
 * Exposed on window as `__notesSeed` in dev builds only.
 */
export async function seedDemoVault(files: Record<string, string>): Promise<void> {
	const fs = vault.fs;
	if (!fs) throw 'Connect a vault first (use browser storage)';

	// ensure every parent directory exists (segments are created top-down)
	const dirs = new Set<string>();
	for (const path of Object.keys(files)) {
		let current = dirName(path);
		while (current) {
			dirs.add(current);
			current = dirName(current);
		}
	}
	for (const dir of [...dirs].sort((a, b) => a.length - b.length)) {
		await fs.createDirectory(dirName(dir), dir.split('/').pop()!);
	}

	for (const [path, content] of Object.entries(files)) {
		await fs.writeFile(path, content);
	}
	vault.version += 1;
	await vault.refreshIndex();
}
