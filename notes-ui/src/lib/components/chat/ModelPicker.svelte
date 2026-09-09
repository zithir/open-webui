<script lang="ts">
	import { tick } from 'svelte';
	import { fly } from 'svelte/transition';
	import {
		models,
		modelsLoading,
		defaultModelId,
		setDefaultModel,
		type ChatModel
	} from '$ui/stores/models';

	let {
		value = $bindable(''),
		disabled = false
	}: { value?: string; disabled?: boolean } = $props();

	let open = $state(false);
	let query = $state('');
	let active = $state(0);
	let savingDefault = $state('');
	let buttonEl: HTMLButtonElement | undefined = $state();
	let searchEl: HTMLInputElement | undefined = $state();
	let listEl: HTMLDivElement | undefined = $state();
	let pickerRect = $state<DOMRect | null>(null);
	let viewportH = $state(0);

	const current = $derived($models.find((model) => model.id === value));

	const filtered = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return $models;
		return $models.filter(
			(model) => model.name.toLowerCase().includes(q) || model.id.toLowerCase().includes(q)
		);
	});

	function syncRect() {
		if (buttonEl) {
			pickerRect = buttonEl.getBoundingClientRect();
			viewportH = window.innerHeight;
		}
	}

	function select(model: ChatModel) {
		value = model.id;
		open = false;
		buttonEl?.focus();
	}

	async function toggle() {
		if (disabled) return;
		if (open) {
			open = false;
			return;
		}
		query = '';
		active = Math.max(0, $models.findIndex((model) => model.id === value));
		open = true;
		await tick();
		searchEl?.focus();
	}

	async function toggleDefault(model: ChatModel) {
		if (savingDefault) return;
		savingDefault = model.id;
		await setDefaultModel($defaultModelId === model.id ? null : model.id);
		savingDefault = '';
	}

	function move(delta: number) {
		if (filtered.length === 0) return;
		let next = active + delta;
		if (next < 0) next = filtered.length - 1;
		if (next >= filtered.length) next = 0;
		active = next;
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'ArrowDown') {
			event.preventDefault();
			move(1);
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			move(-1);
		} else if (event.key === 'Home') {
			event.preventDefault();
			active = 0;
		} else if (event.key === 'End') {
			event.preventDefault();
			active = filtered.length - 1;
		} else if (event.key === 'Enter') {
			event.preventDefault();
			const model = filtered[active];
			if (model) select(model);
		} else if (event.key === 'Escape') {
			event.preventDefault();
			open = false;
			buttonEl?.focus();
		}
	}

	// Keep the highlighted row visible while navigating.
	$effect(() => {
		if (!open) return;
		void active;
		void query;
		listEl?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
	});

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
		aria-haspopup="listbox"
		aria-expanded={open}
		class="flex max-w-64 items-center gap-2 rounded-md border border-line bg-bg px-2.5 py-1.5 font-mono text-[11px] text-ink-dim transition hover:border-line-strong hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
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
			<!-- Opens downward from the trigger; sized to the viewport space below. -->
			<div
				class="fixed z-40"
				style="left: {pickerRect.left}px; top: {pickerRect.bottom + 6}px;"
			>
				<div
					transition:fly={{ y: 4, duration: 120 }}
					class="shadow-pop flex w-72 max-w-[calc(100vw-16px)] flex-col overflow-hidden rounded-md border border-line bg-surface-overlay"
					style="max-height: {Math.max(
						96,
						Math.min(320, viewportH - pickerRect.bottom - 16)
					)}px;"
				>
					<div class="shrink-0 border-b border-line p-1.5">
						<input
							bind:this={searchEl}
							bind:value={query}
							oninput={() => (active = 0)}
							onkeydown={handleKeydown}
							type="text"
							placeholder="Filter models…"
							aria-label="Filter models"
							class="w-full rounded-sm border border-line bg-bg px-2 py-1.5 font-mono text-[11px] text-ink placeholder:text-ink-faint focus:border-accent/60 focus:outline-none"
						/>
					</div>
					<div bind:this={listEl} role="listbox" class="min-h-0 flex-1 overflow-y-auto p-1">
						{#each filtered as model, index (model.id)}
							<div
								role="option"
								aria-selected={model.id === value}
								data-active={index === active}
								class="group flex items-center gap-0.5 rounded-sm {index === active
									? 'bg-accent/10'
									: ''}"
							>
								<button
									type="button"
									class="flex min-w-0 flex-1 items-center gap-2 rounded-sm px-2.5 py-2 text-left text-xs transition-colors {model.id ===
									value
										? 'text-accent-hi'
										: index === active
											? 'text-ink'
											: 'text-ink-dim hover:text-ink'}"
									onclick={() => select(model)}
									onmouseenter={() => (active = index)}
								>
									<span
										class="size-1 shrink-0 rounded-full {model.id === value
											? 'bg-accent'
											: 'bg-line-strong'}"
									></span>
									<span class="truncate" title={model.id}>{model.name}</span>
								</button>
								<button
									type="button"
									disabled={savingDefault === model.id}
									title={$defaultModelId === model.id
										? 'Default model — click to unset'
										: 'Set as default model'}
									aria-label={$defaultModelId === model.id
										? 'Unset default model'
										: 'Set as default model'}
									class="mr-1 shrink-0 rounded-sm p-1 transition {$defaultModelId === model.id
										? 'text-signal'
										: index === active
											? 'text-ink-faint hover:text-signal'
											: 'text-ink-faint opacity-0 group-hover:opacity-100 hover:text-signal'}"
									onclick={() => toggleDefault(model)}
								>
									<svg
										xmlns="http://www.w3.org/2000/svg"
										width="12"
										height="12"
										viewBox="0 0 24 24"
										stroke="currentColor"
										stroke-width="2"
										stroke-linecap="round"
										stroke-linejoin="round"
										fill={$defaultModelId === model.id ? 'currentColor' : 'none'}
									>
										<path
											d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
										/>
									</svg>
								</button>
							</div>
						{:else}
							<p class="px-2.5 py-3 font-mono text-[10px] text-ink-faint">
								{query.trim()
									? 'No models match your filter.'
									: 'No models configured. Set up providers in the official Open WebUI.'}
							</p>
						{/each}
					</div>
				</div>
			</div>
		{/if}
	{/if}
</div>
