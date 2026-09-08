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

<div class="flex h-full min-h-0">
	<div class="flex min-w-0 flex-1 flex-col p-6" class:opacity-60={resizing}>
		{@render children()}
	</div>

	{#if !vault.paneCollapsed}
		<button
			type="button"
			aria-label="Resize notes pane"
			title="Drag to resize · double-click to reset"
			class="group relative z-10 w-px shrink-0 cursor-col-resize bg-line transition-colors hover:bg-accent/60"
			onpointerdown={startResize}
			ondblclick={() => (vault.paneWidth = 400)}
		>
			<span
				class="absolute top-1/2 -left-[3px] h-14 w-[7px] -translate-y-1/2 rounded-full bg-transparent transition-colors group-hover:bg-accent/40"
			></span>
		</button>

		<div
			class="relative shrink-0 {resizing ? '' : 'transition-[width] duration-150'}"
			style="width: {vault.paneWidth}px"
		>
			<NotesPane />
		</div>
	{:else}
		<div class="relative w-0 shrink-0">
			<!-- collapsed: floating expand tab rendered by NotesPane -->
			<NotesPane />
		</div>
	{/if}
</div>
