<script lang="ts">
	import { vault } from '$ui/vault/state.svelte';
	import { baseName, joinPath, type VaultNode } from '$ui/vault/fs';
	import { addAttachment } from '$ui/chat/attachments';

	type FlatRow = { node: VaultNode; depth: number };

	type Dialog =
		| { kind: 'new-file'; dir: string }
		| { kind: 'new-folder'; dir: string }
		| { kind: 'rename'; path: string; name: string }
		| { kind: 'delete'; path: string; name: string }
		| { kind: 'pick-dest'; path: string; action: 'copy' | 'move' };

	let menuFor = $state<string | null>(null);
	let dialog = $state<Dialog | null>(null);
	let dialogInput = $state('');
	let dialogError = $state('');
	let destFolders = $state<{ path: string; name: string }[]>([]);

	// explorer tree state (module instance of the pane)
	const cache = new Map<string, VaultNode[]>();
	let expanded = $state<Set<string>>(new Set());
	let rows = $state<FlatRow[]>([]);
	let walking = false;

	async function ensureList(path: string): Promise<VaultNode[]> {
		if (cache.has(path)) return cache.get(path)!;
		const entries = (await vault.fs?.list(path)) ?? [];
		cache.set(path, entries);
		return entries;
	}

	async function rebuild() {
		if (!vault.fs) return;
		const out: FlatRow[] = [];
		const walk = async (path: string, depth: number): Promise<void> => {
			const entries = await ensureList(path);
			for (const entry of entries) {
				out.push({ node: entry, depth });
				if (entry.kind === 'directory' && expanded.has(entry.path)) {
					await walk(entry.path, depth + 1);
				}
			}
		};
		await walk('', 0);
		rows = out;
	}

	$effect(() => {
		// re-walk whenever the fs changes
		void vault.version;
		cache.clear();
		rebuild();
	});

	function toggle(path: string) {
		const next = new Set(expanded);
		if (next.has(path)) next.delete(path);
		else next.add(path);
		expanded = next;
		rebuild();
	}

	function open(row: FlatRow) {
		if (row.node.kind === 'directory') {
			toggle(row.node.path);
		} else {
			vault.openFileInEditor(row.node.path);
		}
	}

	function dirOf(path: string): string {
		const segments = path.split('/');
		segments.pop();
		return segments.join('/');
	}

	async function uniqueName(dir: string, name: string): Promise<string> {
		const taken = new Set(((await vault.fs?.list(dir)) ?? []).map((entry) => entry.name));
		if (!taken.has(name)) return name;
		const dot = name.lastIndexOf('.');
		const stem = dot > 0 ? name.slice(0, dot) : name;
		const ext = dot > 0 ? name.slice(dot) : '';
		let index = 1;
		while (taken.has(`${stem}-${index}${ext}`)) index++;
		return `${stem}-${index}${ext}`;
	}

	async function duplicate(path: string): Promise<void> {
		if (!vault.fs) return;
		const name = baseName(path);
		const dot = name.lastIndexOf('.');
		const suggested = dot > 0 ? `${name.slice(0, dot)} copy${name.slice(dot)}` : `${name} copy`;
		const finalName = await uniqueName(dirOf(path), suggested);
		await vault.fs.copyTo(path, joinPath(dirOf(path), finalName));
		vault.version += 1;
	}

	async function confirmDialog(): Promise<void> {
		const current = dialog;
		if (!current) return;
		const value = dialogInput.trim();
		try {
			if (current.kind === 'new-file') {
				if (!value) throw 'Name required';
				await vault.newFile(current.dir, value);
			} else if (current.kind === 'new-folder') {
				if (!value) throw 'Name required';
				await vault.newDirectory(current.dir, value);
			} else if (current.kind === 'rename') {
				if (!value || value === current.name) {
					dialog = null;
					return;
				}
				await vault.renameNode(current.path, value);
			} else if (current.kind === 'delete') {
				await vault.removeNode(current.path);
			}
			dialog = null;
		} catch (err) {
			dialogError = typeof err === 'string' ? err : String(err);
		}
	}

	async function beginPickDest(path: string, action: 'copy' | 'move'): Promise<void> {
		if (!vault.fs) return;
		const folders: { path: string; name: string }[] = [{ path: '', name: '(vault root)' }];
		const walk = async (parent: string, depth: number): Promise<void> => {
			if (depth > 6) return;
			const entries = await vault.fs!.list(parent);
			for (const entry of entries) {
				if (entry.kind !== 'directory') continue;
				folders.push({ path: entry.path, name: entry.path });
				await walk(entry.path, depth + 1);
			}
		};
		await walk('', 0);
		destFolders = folders;
		dialog = { kind: 'pick-dest', path, action };
	}

	async function finishCopyMove(target: string): Promise<void> {
		const current = dialog;
		if (!current || current.kind !== 'pick-dest') return;
		try {
			if (current.action === 'copy') {
				await vault.copyNode(current.path, target);
			} else {
				await vault.moveNode(current.path, target);
			}
			dialog = null;
		} catch (err) {
			dialogError = typeof err === 'string' ? err : String(err);
		}
	}
</script>

{#if rows.length === 0}
	<p class="px-3 py-3 font-mono text-[10px] text-ink-faint">empty folder</p>
{:else}
	<div class="min-h-0 flex-1 overflow-y-auto px-1.5 py-1">
		{#each rows as row (row.node.path)}
			{@const isOpen = vault.openFilePath === row.node.path}
			<div class="group relative flex items-center" style="padding-left: {row.depth * 12}px">
				<button
					type="button"
					class="flex min-w-0 flex-1 items-center gap-1.5 rounded-md py-1 pr-2 pl-1.5 text-left text-[12px] transition-colors {row
						.node
						.kind === 'directory'
						? 'text-ink-dim hover:bg-surface-overlay'
						: isOpen
							? 'bg-accent/10 text-accent-hi'
							: 'text-ink hover:bg-surface-overlay'}"
					onclick={() => open(row)}
				>
					{#if row.node.kind === 'directory'}
						<svg
							xmlns="http://www.w3.org/2000/svg"
							width="10"
							height="10"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2.5"
							stroke-linecap="round"
							class="shrink-0 transition-transform {expanded.has(row.node.path) ? 'rotate-90' : ''}"
						>
							<path d="m9 18 6-6-6-6" />
						</svg>
						<svg
							xmlns="http://www.w3.org/2000/svg"
							width="11"
							height="11"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
							stroke-linejoin="round"
							class="shrink-0"
						>
							<path
								d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"
							/>
						</svg>
					{:else}
						<span
							class="ml-[17px] size-1 shrink-0 rounded-full {isOpen ? 'bg-accent' : 'bg-line-strong'}"
						></span>
					{/if}
					<span class="truncate" title={row.node.path}>{row.node.name}</span>
				</button>

				<button
					type="button"
					title="Actions"
					class="flex size-5 shrink-0 items-center justify-center rounded text-ink-faint opacity-0 transition hover:text-ink group-hover:opacity-100 {menuFor ===
					row.node.path
						? 'opacity-100'
						: ''}"
					onclick={(event) => {
						event.stopPropagation();
						menuFor = menuFor === row.node.path ? null : row.node.path;
					}}
				>
					<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
						<circle cx="5" cy="12" r="1.6" />
						<circle cx="12" cy="12" r="1.6" />
						<circle cx="19" cy="12" r="1.6" />
					</svg>
				</button>

				{#if menuFor === row.node.path}
					<button
						type="button"
						aria-label="Close menu"
						class="fixed inset-0 z-20 cursor-default"
						onclick={() => (menuFor = null)}
					></button>
					<div
						class="absolute top-0 right-1 z-30 w-44 rounded-xl border border-line bg-surface-overlay py-1 shadow-[0_16px_48px_-12px_rgba(0,0,0,0.7)]"
					>
						{#if row.node.kind === 'file'}
							<button class="menu-item" onclick={() => { open(row); menuFor = null; }}>Open</button>
							<button class="menu-item" onclick={() => { addAttachment(row.node.name, row.node.path); menuFor = null; }}>Attach to chat</button>
							<button
								class="menu-item"
								onclick={() => {
									menuFor = null;
									duplicate(row.node.path);
								}}
							>
								Duplicate
							</button>
							<button
								class="menu-item"
								onclick={() => {
									menuFor = null;
									dialog = { kind: 'rename', path: row.node.path, name: row.node.name };
									dialogInput = row.node.name;
									dialogError = '';
								}}
							>
								Rename…
							</button>
							<button class="menu-item" onclick={() => { menuFor = null; beginPickDest(row.node.path, 'copy'); }}>Copy to…</button>
							<button class="menu-item" onclick={() => { menuFor = null; beginPickDest(row.node.path, 'move'); }}>Move to…</button>
							<button
								class="menu-item !text-danger-hi"
								onclick={() => {
									menuFor = null;
									dialog = { kind: 'delete', path: row.node.path, name: row.node.name };
									dialogError = '';
								}}
							>
								Delete…
							</button>
						{:else}
							<button class="menu-item" onclick={() => { menuFor = null; dialog = { kind: 'new-file', dir: row.node.path }; dialogInput = 'untitled.md'; dialogError = ''; }}>New file…</button>
							<button class="menu-item" onclick={() => { menuFor = null; dialog = { kind: 'new-folder', dir: row.node.path }; dialogInput = 'new-folder'; dialogError = ''; }}>New folder…</button>
							<button
								class="menu-item"
								onclick={() => {
									menuFor = null;
									dialog = { kind: 'rename', path: row.node.path, name: row.node.name };
									dialogInput = row.node.name;
									dialogError = '';
								}}
							>
								Rename…
							</button>
							<button class="menu-item" onclick={() => { menuFor = null; beginPickDest(row.node.path, 'move'); }}>Move to…</button>
							<button
								class="menu-item !text-danger-hi"
								onclick={() => {
									menuFor = null;
									dialog = { kind: 'delete', path: row.node.path, name: row.node.name };
									dialogError = '';
								}}
							>
								Delete…
							</button>
						{/if}
					</div>
				{/if}
			</div>
		{/each}
	</div>
{/if}

{#if dialog}
	<div class="fixed inset-0 z-50 flex items-center justify-center p-6">
		<button
			type="button"
			aria-label="Cancel"
			class="absolute inset-0 cursor-default bg-black/50"
			onclick={() => (dialog = null)}
		></button>
		<div class="panel relative z-10 w-full max-w-sm rounded-2xl p-5">
			{#if dialog.kind === 'new-file' || dialog.kind === 'new-folder'}
				<p class="microlabel">
					{dialog.kind === 'new-file' ? 'new file' : 'new folder'}{dialog.dir ? ` · ${dialog.dir}` : ' · root'}
				</p>
				<input
					type="text"
					bind:value={dialogInput}
					class="mt-3 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm text-ink focus:border-accent/60 focus:outline-none"
					onkeydown={(event) => event.key === 'Enter' && confirmDialog()}
				/>
			{:else if dialog.kind === 'rename'}
				<p class="microlabel">rename · {dialog.name}</p>
				<input
					type="text"
					bind:value={dialogInput}
					class="mt-3 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm text-ink focus:border-accent/60 focus:outline-none"
					onkeydown={(event) => event.key === 'Enter' && confirmDialog()}
				/>
			{:else if dialog.kind === 'delete'}
				<p class="microlabel">delete</p>
				<p class="mt-3 text-sm text-ink">
					Delete <code class="font-mono text-danger-hi">{dialog.name}</code>? This cannot be
					undone.
				</p>
			{:else if dialog.kind === 'pick-dest'}
				<p class="microlabel">{dialog.action === 'copy' ? 'copy' : 'move'} · {baseName(dialog.path)}</p>
				<p class="mt-2 text-xs text-ink-dim">Choose a destination folder.</p>
				<div class="mt-3 max-h-64 overflow-y-auto rounded-xl border border-line">
					{#each destFolders as folder (folder.path)}
						<button
							type="button"
							class="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-ink-dim transition-colors hover:bg-surface-raised hover:text-ink"
							onclick={() => finishCopyMove(folder.path)}
						>
							<svg
								xmlns="http://www.w3.org/2000/svg"
								width="12"
								height="12"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								stroke-width="2"
								stroke-linecap="round"
								stroke-linejoin="round"
							>
								<path
									d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"
								/>
							</svg>
							<span class="truncate">{folder.name}</span>
						</button>
					{/each}
				</div>
			{/if}

			{#if dialogError && dialog.kind !== 'pick-dest'}
				<p class="mt-2 text-xs text-danger-hi">{dialogError}</p>
			{/if}

			{#if dialog.kind !== 'pick-dest'}
				<div class="mt-4 flex justify-end gap-2">
					<button
						type="button"
						class="rounded-lg border border-line px-3 py-1.5 font-mono text-[10px] text-ink-dim transition hover:text-ink"
						onclick={() => (dialog = null)}
					>
						cancel
					</button>
					<button
						type="button"
						class="rounded-lg px-3 py-1.5 font-mono text-[10px] font-semibold text-[#07211f] {dialog.kind ===
						'delete'
							? 'bg-danger-hi'
							: 'bg-gradient-to-b from-accent-hi to-accent-lo'}"
						onclick={confirmDialog}
					>
						confirm
					</button>
				</div>
			{/if}
		</div>
	</div>
{/if}
