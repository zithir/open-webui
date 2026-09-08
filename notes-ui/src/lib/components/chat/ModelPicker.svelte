<script lang="ts">
	import { models, modelsLoading, type ChatModel } from '$ui/stores/models';
	import { fly } from 'svelte/transition';

	let {
		value = $bindable(''),
		disabled = false
	}: { value?: string; disabled?: boolean } = $props();

	let open = $state(false);
	let buttonEl: HTMLButtonElement | undefined = $state();
	let pickerRect = $state<DOMRect | null>(null);

	const current = $derived($models.find((model) => model.id === value));

	function syncRect() {
		if (buttonEl) pickerRect = buttonEl.getBoundingClientRect();
	}

	function select(model: ChatModel) {
		value = model.id;
		open = false;
	}

	function toggle() {
		if (disabled) return;
		open = !open;
	}

	// The dropdown is rendered with `position: fixed` so it escapes the panel's
	// overflow-hidden clipping; keep it anchored to the button while open.
	$effect(() => {
		if (!open) return;
		syncRect();
		window.addEventListener('resize', syncRect);
		window.addEventListener('scroll', syncRect, true);
		return () => {
			window.removeEventListener('resize', syncRect);
			window.removeEventListener('scroll', syncRect, true);
		};
	});
</script>

<div class="relative">
	<button
		bind:this={buttonEl}
		type="button"
		onclick={toggle}
		disabled={disabled}
		class="flex max-w-64 items-center gap-2 rounded-lg border border-line bg-bg px-2.5 py-1.5 font-mono text-[11px] text-ink-dim transition hover:border-line-strong hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
		title={current?.name ?? 'Select model'}
	>
		<span class="size-1.5 shrink-0 rounded-full bg-accent"></span>
		<span class="truncate">
			{#if $modelsLoading && $models.length === 0}
				loading models…
			{:else if current}
				{current.name}
			{:else if $models.length === 0}
				no models available
			{:else}
				select model
			{/if}
		</span>
		<svg
			xmlns="http://www.w3.org/2000/svg"
			width="10"
			height="10"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2.5"
			stroke-linecap="round"
			stroke-linejoin="round"
			class="shrink-0 opacity-60"
		>
			<path d="m6 9 6 6 6-6" />
		</svg>
	</button>

	{#if open}
		<!-- click-away overlay -->
		<button
			type="button"
			aria-label="Close model picker"
			class="fixed inset-0 z-30 cursor-default"
			onclick={() => (open = false)}
		></button>
		{#if pickerRect}
			<div
				class="fixed z-40"
				style="left: {pickerRect.left}px; top: {pickerRect.top - 6}px; transform: translateY(-100%);"
			>
				<div
					transition:fly={{ y: 4, duration: 120 }}
					class="w-72 max-w-[calc(100vw-16px)] overflow-y-auto rounded-xl border border-line bg-surface-overlay p-1 shadow-[0_16px_48px_-12px_rgba(0,0,0,0.7)]"
					style="max-height: {Math.max(96, Math.min(288, pickerRect.top - 16))}px;"
				>
					{#each $models as model (model.id)}
						<button
							type="button"
							class="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors {model.id ===
							value
								? 'bg-accent/10 text-accent-hi'
								: 'text-ink-dim hover:bg-surface-raised hover:text-ink'}"
							onclick={() => select(model)}
						>
							<span
								class="size-1 shrink-0 rounded-full {model.id === value ? 'bg-accent' : 'bg-line-strong'}"
							></span>
							<span class="truncate" title={model.id}>{model.name}</span>
						</button>
					{:else}
						<p class="px-2.5 py-3 font-mono text-[10px] text-ink-faint">
							No models configured. Set up providers in the official Open WebUI.
						</p>
					{/each}
				</div>
			</div>
		{/if}
	{/if}
</div>
