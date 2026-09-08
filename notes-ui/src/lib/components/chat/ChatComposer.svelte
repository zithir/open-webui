<script lang="ts">
	import { attachments, addAttachment, removeAttachment, setAttachmentMode } from '$ui/chat/attachments';
	import { vault } from '$ui/vault/state.svelte';
	import { baseName } from '$ui/vault/fs';
	import { fly } from 'svelte/transition';

	let {
		onSend,
		onStop,
		generating = false,
		disabled = false,
		placeholder = 'Message a model…'
	}: {
		onSend: (text: string) => void;
		onStop?: () => void;
		generating?: boolean;
		disabled?: boolean;
		placeholder?: string;
	} = $props();

	let text = $state('');
	let textareaEl: HTMLTextAreaElement | undefined = $state();

	const busy = $derived(generating || disabled);

	/* ------------------------------------------------------------------ */
	/* @-mention dropdown                                                  */
	/* ------------------------------------------------------------------ */

	const PAGE_SIZE = 5;

	let mentionOpen = $state(false);
	let mentionQuery = $state('');
	let mentionTokenStart = $state(0);
	let mentionPage = $state(0);
	let mentionActive = $state(0);

	type MentionItem = { display: string; path: string; pinned?: boolean };

	const rankedMentions = $derived.by(() => {
		const query = mentionQuery.toLowerCase();
		const items: MentionItem[] = [];

		const openPath = vault.openFilePath;
		if (openPath) {
			const display = baseName(openPath);
			if (
				!query ||
				display.toLowerCase().includes(query) ||
				openPath.toLowerCase().includes(query)
			) {
				items.push({ display, path: openPath, pinned: true });
			}
		}

		if (vault.connected) {
			const matches = vault.index
				.filter((path) => {
					if (path === openPath) return false;
					if (!query) return true;
					return path.toLowerCase().includes(query);
				})
				.sort((a, b) => {
					const aBase = baseName(a).toLowerCase();
					const bBase = baseName(b).toLowerCase();
					const aStarts = aBase.startsWith(query) ? 0 : 1;
					const bStarts = bBase.startsWith(query) ? 0 : 1;
					return aStarts - bStarts || aBase.localeCompare(bBase);
				});
			for (const path of matches) {
				items.push({ display: baseName(path), path });
			}
		}

		return items;
	});

	const mentionPages = $derived(Math.max(1, Math.ceil(rankedMentions.length / PAGE_SIZE)));
	const mentionItems = $derived(rankedMentions.slice(mentionPage * PAGE_SIZE, mentionPage * PAGE_SIZE + PAGE_SIZE));

	function updateMentionState() {
		if (!textareaEl) return;
		const caret = textareaEl.selectionStart ?? 0;
		const before = text.slice(0, caret);
		const match = before.match(/@([^\s@]*)$/);
		if (match && (vault.openFilePath || vault.index.length > 0)) {
			mentionOpen = true;
			mentionQuery = match[1];
			mentionTokenStart = caret - match[0].length;
			mentionPage = 0;
			mentionActive = 0;
		} else {
			mentionOpen = false;
		}
	}

	function mentionNavigate(delta: number) {
		const total = rankedMentions.length;
		if (total === 0) return;
		let global = mentionPage * PAGE_SIZE + mentionActive + delta;
		if (global < 0) global = 0;
		if (global >= total) global = total - 1;
		mentionPage = Math.floor(global / PAGE_SIZE);
		mentionActive = global % PAGE_SIZE;
	}

	function mentionSelect(item: MentionItem) {
		if (!textareaEl) return;
		const caret = textareaEl.selectionStart ?? text.length;
		const before = text.slice(0, mentionTokenStart);
		const after = text.slice(caret);
		text = `${before}@${item.display} ${after}`;
		mentionOpen = false;
		addAttachment(item.display, item.path);
		// put the caret after the inserted token
		const caretTarget = before.length + item.display.length + 2;
		requestAnimationFrame(() => {
			textareaEl?.focus();
			textareaEl?.setSelectionRange(caretTarget, caretTarget);
		});
	}

	function mentionClose() {
		mentionOpen = false;
	}

	/* ------------------------------------------------------------------ */
	/* Composer core                                                       */
	/* ------------------------------------------------------------------ */

	function resize() {
		if (textareaEl) {
			textareaEl.style.height = 'auto';
			textareaEl.style.height = Math.min(textareaEl.scrollHeight, 200) + 'px';
		}
	}

	function handleKeydown(event: KeyboardEvent) {
		if (mentionOpen) {
			if (event.key === 'ArrowDown') {
				event.preventDefault();
				mentionNavigate(1);
				return;
			}
			if (event.key === 'ArrowUp') {
				event.preventDefault();
				mentionNavigate(-1);
				return;
			}
			if (event.key === 'Enter') {
				event.preventDefault();
				const item = mentionItems[mentionActive];
				if (item) {
					mentionSelect(item);
				} else {
					mentionClose();
					submit();
				}
				return;
			}
			if (event.key === 'Escape') {
				event.preventDefault();
				mentionClose();
				return;
			}
		}
		if (event.key === 'Enter' && !event.shiftKey) {
			event.preventDefault();
			submit();
		}
	}

	function submit() {
		const content = text.trim();
		if (!content || busy || disabled) return;
		onSend(content);
		text = '';
		resize();
	}

	export function focus() {
		textareaEl?.focus();
	}
</script>

<div class="flex flex-col gap-1.5">
	<!-- attachment chips -->
		{#if $attachments.length > 0}
			<div class="flex flex-wrap items-center gap-1.5">
				{#each $attachments as item (item.id)}
					<div
						class="flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] transition-colors {item
							.mode === 'upload'
							? 'border-signal/40 bg-signal/10 text-signal-hi'
							: 'border-accent/30 bg-accent/10 text-accent-hi'}"
					>
						<button
							type="button"
							title="Switch context mode: inline (live content) ↔ upload (backend RAG)"
							onclick={() => setAttachmentMode(item.id, item.mode === 'inline' ? 'upload' : 'inline')}
						>
							{#if item.mode === 'upload' && item.uploading}
								uploading…
							{:else if item.mode === 'upload'}
								@{item.display} → RAG
							{:else}
								@{item.display}
							{/if}
						</button>
						<button
							type="button"
							aria-label="Remove attachment"
							title="Remove"
							class="text-ink-faint transition hover:text-danger-hi"
							onclick={() => removeAttachment(item.id)}
						>
							×
						</button>
					</div>
				{/each}
			</div>
		{/if}

	<div class="flex items-end gap-2">
		<div
			class="relative flex min-h-11 flex-1 items-center rounded-xl border border-line bg-surface px-4 py-2.5 transition-colors focus-within:border-accent/50"
		>
			<textarea
				bind:this={textareaEl}
				bind:value={text}
				oninput={() => {
					resize();
					updateMentionState();
				}}
				onkeyup={updateMentionState}
				onclick={updateMentionState}
				onkeydown={handleKeydown}
				onblur={() => setTimeout(mentionClose, 120)}
				rows="1"
				{placeholder}
				{disabled}
				class="max-h-[200px] w-full flex-1 resize-none bg-transparent text-sm text-ink outline-none placeholder:text-ink-faint disabled:opacity-60"
			></textarea>

			{#if mentionOpen && (mentionItems.length > 0 || mentionQuery === '')}
				<div
					transition:fly={{ y: 4, duration: 100 }}
					class="absolute bottom-full left-0 z-40 mb-1.5 w-80 rounded-xl border border-line bg-surface-overlay p-1 shadow-[0_16px_48px_-12px_rgba(0,0,0,0.7)]"
				>
					<p class="microlabel !text-[8px] px-2 pt-1 pb-0.5">
						notes · {mentionPage + 1}/{mentionPages}
					</p>
					{#each mentionItems as item, index (item.path)}
						<button
							type="button"
							class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors {index ===
							mentionActive
								? 'bg-accent/10 text-accent-hi'
								: 'text-ink-dim hover:bg-surface-raised'}"
							onclick={() => mentionSelect(item)}
							onmouseenter={() => (mentionActive = index)}
						>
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
								class="shrink-0 opacity-70"
							>
								<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
								<path d="M14 2v4a2 2 0 0 0 2 2h4" />
							</svg>
							<span class="truncate font-mono">
								{item.display}{item.pinned ? ' (open)' : ''}
							</span>
							<span class="ml-auto shrink-0 truncate font-mono text-[9px] text-ink-faint" title={item.path}>
								{item.path}
							</span>
						</button>
					{:else}
						<p class="px-2 py-2 font-mono text-[10px] text-ink-faint">no matching files</p>
					{/each}
				</div>
			{/if}
		</div>

		{#if generating}
			<button
				type="button"
				onclick={onStop}
				title="Stop generating"
				aria-label="Stop generating"
				class="flex size-11 shrink-0 items-center justify-center rounded-xl border border-danger/40 bg-danger/10 text-danger-hi transition hover:bg-danger/20"
			>
				<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
					<rect x="6" y="6" width="12" height="12" rx="2" />
				</svg>
			</button>
		{:else}
			<button
				type="button"
				onclick={submit}
				disabled={busy || disabled}
				aria-label="Send message"
				title="Send (Enter)"
				class="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-accent-hi to-accent-lo text-[#07211f] transition hover:brightness-110 disabled:opacity-40"
			>
				<svg
					xmlns="http://www.w3.org/2000/svg"
					width="15"
					height="15"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2.5"
					stroke-linecap="round"
					stroke-linejoin="round"
				>
					<path d="m5 12 14 0" />
					<path d="m12 5 7 7-7 7" />
				</svg>
			</button>
		{/if}
	</div>

	<p class="px-1 font-mono text-[10px] text-ink-faint">
		enter to send &middot; shift+enter newline &middot; @ to reference a note
	</p>
</div>
