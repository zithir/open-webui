<script lang="ts">
	import { onMount } from 'svelte';
	import { vault } from '$ui/vault/state.svelte';
	import NotesPane from '$ui/components/notes/NotesPane.svelte';

	let { children }: { children: unknown } = $props();

	let resizing = $state(false);

	onMount(() => {
		// restore the last-used vault + last opened file (gracefully no-ops)
		vault.restoreVault().then(() => vault.restoreOpenFile());
	});

	function startResize(event: PointerEvent) {
		event.preventDefault();
		resizing = true;
		const move = (e: PointerEvent) => {
			const width = Math.min(Math.max(window.innerWidth - e.clientX, 280), 760);
			vault.paneWidth = width;
		};
		const up = () => {
			resizing = false;
			window.removeEventListener('pointermove', move);
			window.removeEventListener('pointerup', up);
		};
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', up);
	}
</script>

<div class="relative flex h-full min-h-0">
	<div class="flex min-w-0 flex-1 flex-col" class:opacity-60={resizing}>
		{@render children()}
	</div>

	<button
		type="button"
		aria-label="Resize notes pane"
		title="Drag to resize · double-click to reset"
		class="group relative z-10 w-px shrink-0 cursor-col-resize bg-line transition-[background-color,opacity] duration-150 hover:bg-accent/60 {vault.paneCollapsed
			? 'pointer-events-none opacity-0'
			: ''}"
		onpointerdown={startResize}
		ondblclick={() => (vault.paneWidth = 400)}
	>
		<span
			class="absolute top-1/2 -left-[3px] h-14 w-[7px] -translate-y-1/2 rounded-sm bg-transparent transition-colors group-hover:bg-accent/40"
		></span>
	</button>

	<!-- pane stays mounted; width animates between 0 and paneWidth -->
	<div
		class="relative shrink-0 overflow-hidden {resizing ? '' : 'transition-[width] duration-200 ease-out'}"
		style="width: {vault.paneCollapsed ? 0 : vault.paneWidth}px"
		inert={vault.paneCollapsed}
	>
		<!-- fixed inner width so content doesn't reflow while animating -->
		<div class="h-full" style="width: {vault.paneWidth}px">
			<NotesPane />
		</div>
	</div>

	<!-- pane toggle · pinned to the top-right corner in both states -->
	<button
		type="button"
		aria-label={vault.paneCollapsed ? 'Show notes pane' : 'Hide notes pane'}
		aria-expanded={!vault.paneCollapsed}
		title={vault.paneCollapsed ? 'Show notes pane' : 'Hide notes pane'}
		class="absolute top-4 right-3 z-30 flex size-6 items-center justify-center rounded-md border text-ink-faint transition-all duration-200 hover:text-ink hover:bg-surface-overlay {vault.paneCollapsed
			? 'border-line bg-surface'
			: 'border-transparent'}"
		onclick={() => (vault.paneCollapsed = !vault.paneCollapsed)}
	>
		<svg
			xmlns="http://www.w3.org/2000/svg"
			width="13"
			height="13"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
			class="transition-transform duration-200 {vault.paneCollapsed ? '' : 'rotate-180'}"
		>
			<path d="m15 18-6-6 6-6" />
		</svg>
	</button>
</div>
