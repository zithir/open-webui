<script lang="ts">
	import { fly } from 'svelte/transition';
	import { vault } from '$ui/vault/state.svelte';
	import { baseName } from '$ui/vault/fs';
	import type { MessageNoteSegment } from '$ui/chat/messages';

	let { note }: { note: MessageNoteSegment } = $props();

	const POPOVER_WIDTH = 384; // w-96
	const POPOVER_HEIGHT = 300; // header + max-h-56 body + footer, approx

	let chipEl: HTMLButtonElement | undefined = $state();
	let popEl: HTMLDivElement | undefined = $state();
	let open = $state(false);
	let placement = $state<{ left: number; top?: number; bottom?: number }>({ left: 0 });
	let hideTimer: ReturnType<typeof setTimeout> | undefined;
	let sizeChanged = $state(false);

	const inVault = $derived(vault.connected && vault.index.includes(note.path));
	const unavailableReason = $derived(
		vault.connected ? 'note not found in current vault' : 'vault not connected'
	);

	const popStyle = $derived(
		placement.top != null
			? `left:${placement.left}px; top:${placement.top}px`
			: `left:${placement.left}px; bottom:${placement.bottom}px`
	);

	$effect(() => {
		return () => {
			clearTimeout(hideTimer);
			window.removeEventListener('scroll', onWindowScroll, true);
		};
	});

	/**
	 * Any outer scroll moves the chip out from under the fixed popover — close.
	 * Scroll events from inside the popover (its own scrollable body) must be
	 * ignored so reading longer notes doesn't dismiss it.
	 */
	function onWindowScroll(event: Event) {
		if (popEl && event.target instanceof Node && popEl.contains(event.target)) return;
		hideNow();
	}

	function show() {
		clearTimeout(hideTimer);
		if (chipEl) {
			const rect = chipEl.getBoundingClientRect();
			const margin = 8;
			const left = Math.min(
				Math.max(margin, rect.left),
				window.innerWidth - POPOVER_WIDTH - margin
			);
			placement =
				rect.top > POPOVER_HEIGHT + margin * 2
					? { left, bottom: window.innerHeight - rect.top + 6 }
					: { left, top: rect.bottom + 6 };
		}
		open = true;
		void checkChanged();
		window.addEventListener('scroll', onWindowScroll, true);
	}

	function hideNow() {
		clearTimeout(hideTimer);
		open = false;
		window.removeEventListener('scroll', onWindowScroll, true);
	}

	/** Delayed hide so the pointer can travel from the chip into the popover. */
	function scheduleHide() {
		clearTimeout(hideTimer);
		hideTimer = setTimeout(hideNow, 120);
	}

	function toggle() {
		if (open) hideNow();
		else show();
	}

	function formatBytes(bytes?: number): string {
		if (bytes == null) return '';
		return bytes >= 1024 ? `${(bytes / 1024).toFixed(1)} kB` : `${bytes} B`;
	}

	function openInEditor() {
		hideNow();
		vault.paneCollapsed = false;
		void vault.openFileInEditor(note.path);
	}

	/**
	 * Lightweight staleness check: compare the note's current byte size on disk
	 * with the size recorded at send time. Sizes differing means the note may
	 * have changed since the message was sent (no exact content diff).
	 */
	async function checkChanged(): Promise<void> {
		sizeChanged = false;
		if (note.bytes == null || !vault.connected || !vault.fs) return;
		if (!vault.index.includes(note.path)) return;
		try {
			const size = await vault.fs.statSize(note.path);
			if (size != null) sizeChanged = size !== note.bytes;
		} catch {
			// stat failed — no reliable signal, skip the alert
		}
	}
</script>

<button
	type="button"
	bind:this={chipEl}
	title="Referenced note · hover to preview"
	class="inline-flex cursor-default items-center gap-1 rounded border border-accent/40 bg-accent/20 px-2 py-0.5 align-middle font-mono text-[10px] text-accent-hi transition-colors hover:border-accent/60 hover:bg-accent/30"
	onmouseenter={show}
	onmouseleave={scheduleHide}
	onfocus={show}
	onblur={scheduleHide}
	onclick={toggle}
>
	<svg
		xmlns="http://www.w3.org/2000/svg"
		width="10"
		height="10"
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
	@{baseName(note.path)}
</button>

{#if open}
	<div
		bind:this={popEl}
		transition:fly={{ y: 4, duration: 100 }}
		style={popStyle}
		role="tooltip"
		class="shadow-pop fixed z-50 w-96 rounded-md border border-line bg-surface-overlay"
		onmouseenter={show}
		onmouseleave={scheduleHide}
	>
		<div class="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
			<p class="microlabel !text-[8px] truncate" title={note.path}>referenced note</p>
			<p class="shrink-0 font-mono text-[9px] text-ink-faint">
				{formatBytes(note.bytes)}{note.truncated ? ' · truncated' : ''}
			</p>
		</div>

		{#if sizeChanged}
			<div class="flex items-center gap-1.5 border-b border-line bg-signal/10 px-3 py-1.5">
				<svg
					xmlns="http://www.w3.org/2000/svg"
					width="10"
					height="10"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					class="shrink-0 text-signal-hi"
				>
					<path
						d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"
					/>
					<path d="M12 9v4" />
					<path d="M12 17h.01" />
				</svg>
				<p class="truncate font-mono text-[9px] text-signal-hi">
					note may have changed since it was sent
				</p>
			</div>
		{/if}

		<div class="max-h-56 overflow-y-auto px-3 py-2">
			{#if note.error}
				<p class="font-mono text-[11px] text-danger-hi">read failed: {note.error}</p>
			{:else}
				<pre
					class="whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-ink-dim"
					>{note.body}</pre
				>
			{/if}
		</div>

		<div class="flex items-center justify-between gap-2 border-t border-line px-3 py-2">
			<button
				type="button"
				class="btn-secondary px-2 py-1 font-mono text-[10px] disabled:cursor-not-allowed disabled:opacity-40"
				disabled={!inVault}
				title={inVault ? 'Open this note in the editor' : unavailableReason}
				onclick={openInEditor}
			>
				open note
			</button>
			{#if !inVault}
				<span class="truncate font-mono text-[9px] text-ink-faint">{unavailableReason}</span>
			{/if}
		</div>
	</div>
{/if}
