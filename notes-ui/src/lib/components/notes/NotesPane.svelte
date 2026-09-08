<script lang="ts">
	import { vault } from '$ui/vault/state.svelte';
	import Explorer from '$ui/components/notes/Explorer.svelte';
	import Editor from '$ui/components/notes/Editor.svelte';

	let explorerOpen = $state(true);
</script>

{#if vault.paneCollapsed}
	<!-- collapsed: floating expand tab -->
	<button
		type="button"
		title="Show notes pane"
		class="absolute top-1/2 right-2 z-20 flex h-9 w-7 -translate-y-1/2 items-center justify-center rounded-md border border-line bg-surface text-ink-dim transition hover:border-line-strong hover:text-ink"
		onclick={() => (vault.paneCollapsed = false)}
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
		>
			<path d="m9 18 6-6-6-6" />
		</svg>
	</button>
{:else}
	<div class="panel rise flex h-full w-full flex-col overflow-hidden" style="--stagger: 2">
		<!-- pane header -->
		<div class="flex shrink-0 items-center justify-between gap-2 border-b border-line px-3 py-2.5">
			<div class="flex min-w-0 items-center gap-2">
				<p class="microlabel truncate">
					{vault.connected ? `vault · ${vault.name}` : 'vault'}
				</p>
				{#if vault.connected}
					<span
						class="shrink-0 rounded border border-line px-1 py-0.5 font-mono text-[9px] text-ink-faint"
						title="storage adapter"
					>
						{vault.kind === 'fs-access' ? 'disk' : 'browser'}
					</span>
					{#if vault.indexStatus === 'capped'}
						<span class="shrink-0 font-mono text-[9px] text-signal-hi">index capped</span>
					{/if}
				{/if}
			</div>

			<div class="flex shrink-0 items-center gap-1">
				{#if vault.connected}
					<button
						type="button"
						title="Rebuild file index"
						class="flex size-6 items-center justify-center rounded-md text-ink-faint transition hover:text-ink"
						onclick={() => vault.refreshIndex()}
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
							<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
							<path d="M21 3v5h-5" />
							<path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
							<path d="M8 16H3v5" />
						</svg>
					</button>
				{/if}
				<button
					type="button"
					title="Hide notes pane"
					class="flex size-6 items-center justify-center rounded-md text-ink-faint transition hover:text-ink"
					onclick={() => (vault.paneCollapsed = true)}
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
					>
						<path d="m15 18-6-6 6-6" />
					</svg>
				</button>
			</div>
		</div>

		{#if !vault.connected}
			<!-- connect state -->
			<div class="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
				{#if vault.needsGrant}
					<div
						class="flex size-11 items-center justify-center rounded-full border border-signal/40 bg-signal/10"
					>
						<svg
							xmlns="http://www.w3.org/2000/svg"
							width="18"
							height="18"
							viewBox="0 0 24 24"
							fill="none"
							stroke="#ecbf75"
							stroke-width="1.75"
							stroke-linecap="round"
							stroke-linejoin="round"
						>
							<rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
							<path d="M7 11V7a5 5 0 0 1 10 0v4" />
						</svg>
					</div>
					<p class="max-w-44 text-xs leading-relaxed text-ink-dim">
						Your folder needs access re-granted after a page reload.
					</p>
					<button
						type="button"
						class="rounded-lg bg-gradient-to-b from-signal-hi to-signal px-4 py-2 text-xs font-semibold text-[#221a05] transition hover:brightness-110"
						onclick={() => vault.grantVault()}
					>
						Restore access
					</button>
				{:else}
					<div
						class="flex size-11 items-center justify-center rounded-full border border-accent/30 bg-accent/10"
					>
						<svg
							xmlns="http://www.w3.org/2000/svg"
							width="18"
							height="18"
							viewBox="0 0 24 24"
							fill="none"
							stroke="#74ded3"
							stroke-width="1.75"
							stroke-linecap="round"
							stroke-linejoin="round"
						>
							<path
								d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"
							/>
						</svg>
					</div>
					<p class="max-w-44 text-xs leading-relaxed text-ink-dim">
						Connect a local folder to browse and edit text files alongside the chat.
					</p>
					<div class="flex flex-col gap-2">
						<button
							type="button"
							class="rounded-lg bg-gradient-to-b from-accent-hi to-accent-lo px-4 py-2 text-xs font-semibold text-[#07211f] transition hover:brightness-110"
							onclick={() => vault.connectDisk()}
						>
							Open folder…
						</button>
						<button
							type="button"
							class="rounded-lg border border-line px-4 py-2 font-mono text-[10px] text-ink-dim transition hover:text-ink"
							onclick={() => vault.connectOpfs()}
							title="Private in-browser storage; works without directory permissions"
						>
							use browser storage
						</button>
					</div>
				{/if}
			</div>
		{:else}
			<!-- explorer + editor -->
			<div class="flex min-h-0 flex-1 flex-col">
				<div class="flex shrink-0 flex-col border-b border-line/60">
					<button
						type="button"
						class="flex items-center gap-2 px-3 py-1.5 text-left"
						onclick={() => (explorerOpen = !explorerOpen)}
					>
						<svg
							xmlns="http://www.w3.org/2000/svg"
							width="10"
							height="10"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2.5"
							stroke-linecap="round"
							class="text-ink-faint transition-transform {explorerOpen ? 'rotate-90' : ''}"
						>
							<path d="m9 18 6-6-6-6" />
						</svg>
						<p class="microlabel !tracking-[0.1em]">explorer</p>
						<span class="font-mono text-[9px] text-ink-faint">{vault.index.length} files</span>
					</button>
					{#if explorerOpen}
						<div class="flex max-h-52 min-h-32 flex-col">
							<Explorer />
						</div>
					{/if}
				</div>

				<div class="flex min-h-0 flex-1 flex-col">
					<Editor onClose={() => vault.closeFile()} />
				</div>
			</div>
		{/if}
	</div>
{/if}
