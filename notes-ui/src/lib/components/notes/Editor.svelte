<script lang="ts">
	import { EditorView, basicSetup } from 'codemirror';
	import { EditorState } from '@codemirror/state';
	import { oneDark } from '@codemirror/theme-one-dark';
	import { defaultHighlightStyle, syntaxHighlighting } from '@codemirror/language';
	import { languageFor } from '$ui/vault/highlight';
	import { vault } from '$ui/vault/state.svelte';
	import { theme } from '$ui/stores/theme.svelte';
	import { addAttachment } from '$ui/chat/attachments';
	import { baseName } from '$ui/vault/fs';

	let { onClose }: { onClose?: () => void } = $props();

	// Chrome colors ride on design tokens, so both themes stay in sync with the
	// app shell; only the syntax highlight layer swaps between light/dark.
	const notesTheme = EditorView.theme({
		'&': { fontSize: '13px', backgroundColor: 'transparent', height: '100%' },
		'.cm-content': { fontFamily: 'var(--font-mono)', padding: '10px 0' },
		'.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '1.6' },
		'.cm-gutters': {
			backgroundColor: 'transparent',
			color: 'var(--color-ink-faint)',
			border: 'none',
			paddingLeft: '6px'
		},
		'.cm-activeLine': { backgroundColor: 'color-mix(in oklab, var(--color-accent) 5%, transparent)' },
		'.cm-activeLineGutter': { backgroundColor: 'color-mix(in oklab, var(--color-accent) 8%, transparent)' },
		'.cm-selectionBackground, ::selection': {
			backgroundColor: 'color-mix(in oklab, var(--color-accent) 22%, transparent) !important'
		}
	});

	let containerEl: HTMLDivElement | undefined = $state();
	let view: EditorView | null = null;

	$effect(() => {
		const path = vault.openFilePath;
		if (!path || !containerEl) return;

		let disposed = false;
		const content = vault.openContent;
		const dark = theme.resolved === 'dark';

		// No `await` here — svelte 5 wraps awaited calls in effects in a way that
		// breaks plain promises; a .then chain keeps this deterministic.
		languageFor(path)
			.then((language) => {
				if (disposed || !containerEl || vault.openFilePath !== path) return;
				try {
					createEditor(content, language, dark);
				} catch (err) {
					console.error('[notes-ui] editor create failed', err);
				}
			})
			.catch(() => {
				if (!disposed && containerEl && vault.openFilePath === path) {
					try {
						createEditor(content, null, dark);
					} catch (err) {
						console.error('[notes-ui] editor create failed', err);
					}
				}
			});

		return () => {
			disposed = true;
			view?.destroy();
			view = null;
		};
	});

	function createEditor(initialContent: string, language: unknown, dark: boolean) {
		if (!containerEl) return;
		const extensions = [
			basicSetup,
			dark ? oneDark : syntaxHighlighting(defaultHighlightStyle),
			notesTheme,
			EditorView.updateListener.of((update) => {
				if (update.docChanged) {
					vault.setBuffer(update.state.doc.toString());
				}
			})
		];
		view = new EditorView({
			parent: containerEl,
			state: EditorState.create({
				doc: initialContent,
				extensions
			})
		});
		containerEl.querySelector('textarea')?.focus();
	}

	async function handleSave() {
		await vault.saveOpenFile();
	}

	function handleSaveKey(event: KeyboardEvent) {
		if (!vault.openFilePath) return;
		if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
			event.preventDefault();
			vault.saveOpenFile();
		}
	}
</script>

<svelte:window onkeydown={handleSaveKey} />

<div class="flex min-h-0 flex-1 flex-col overflow-hidden border-t border-line">
	<!-- editor header -->
	<div class="flex shrink-0 items-center justify-between gap-2 px-3 py-2">
		<div class="flex min-w-0 items-center gap-2">
			<code class="truncate font-mono text-[11px] text-ink-dim" title={vault.openFilePath ?? ''}>
				{vault.openFilePath ?? 'no file open'}
			</code>
			{#if vault.dirty}
				<span class="size-1.5 shrink-0 rounded-full bg-signal" title="unsaved changes"></span>
			{/if}
		</div>

		<div class="flex shrink-0 items-center gap-1.5">
			{#if vault.openFilePath}
				<button
					type="button"
					title="Attach this note to the current chat"
					class="flex size-6 items-center justify-center rounded-md border border-line text-ink-dim transition hover:border-accent/40 hover:text-accent-hi"
					onclick={() => vault.openFilePath && addAttachment(baseName(vault.openFilePath), vault.openFilePath)}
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
						<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
					</svg>
				</button>
				<button
					type="button"
					title="Close file"
					class="flex size-6 items-center justify-center rounded-md text-ink-faint transition hover:text-ink"
					onclick={onClose}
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
					>
						<path d="M18 6 6 18M6 6l12 12" />
					</svg>
				</button>
			{/if}
		</div>
	</div>

	<!-- editor body -->
	{#if vault.openFilePath}
		<div class="relative min-h-0 flex-1 overflow-hidden">
			<div bind:this={containerEl} class="h-full overflow-y-auto"></div>
		</div>
		<div class="flex shrink-0 items-center justify-between gap-2 px-3 pb-2 pt-1.5">
			<p class="font-mono text-[9px] tracking-wide text-ink-faint">
				cmd+s save &middot; attach to include in chat context
			</p>
			<button
				type="button"
				onclick={() => vault.saveOpenFile()}
				disabled={!vault.dirty}
				class="rounded-md border px-3 py-1.5 font-mono text-[10px] transition {vault.dirty
					? 'border-accent/50 bg-accent/10 text-accent-hi hover:bg-accent/20'
					: 'border-line text-ink-faint'}"
			>
				{vault.dirty ? 'save changes' : 'saved'}
			</button>
		</div>
	{:else}
		<div class="flex min-h-0 flex-1 items-center justify-center p-6 text-center">
			<p class="max-w-44 text-xs leading-relaxed text-ink-faint">
				Select a file in the explorer to edit it here.
			</p>
		</div>
	{/if}
</div>
