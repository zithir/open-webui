<script lang="ts">
	import { goto } from '$app/navigation';
	import AppShell from '$ui/components/AppShell.svelte';
	import { vault } from '$ui/vault/state.svelte';
</script>

<svelte:head>
	<title>notes/ui</title>
</svelte:head>

<AppShell active="vault">
	<div class="h-full overflow-y-auto p-6">
		<div class="mx-auto grid max-w-4xl gap-6 lg:grid-cols-2">
			<!-- vault panel -->
			<div class="panel rise rounded-2xl p-6" style="--stagger: 1">
				<div class="flex items-center justify-between">
					<p class="microlabel">vault &middot; local text files</p>
					{#if vault.connected}
						<button
							class="font-mono text-[10px] text-ink-faint transition hover:text-danger-hi"
							onclick={() => vault.disconnect()}
						>
							disconnect
						</button>
					{/if}
				</div>

				{#if vault.connected}
					<div class="mt-5 rounded-xl border border-accent/25 bg-accent/5 px-6 py-8 text-center">
						<div
							class="mx-auto flex size-12 items-center justify-center rounded-full border border-accent/30 bg-accent/10"
						>
							<svg
								xmlns="http://www.w3.org/2000/svg"
								width="20"
								height="20"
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
						<h2 class="mt-4 truncate text-sm font-semibold text-ink" title={vault.name}>
							{vault.name}
						</h2>
						<p class="mt-1.5 font-mono text-[10px] text-ink-faint">
							{vault.index.length} files indexed &middot; {vault.kind === 'fs-access'
								? 'folder on disk'
								: 'browser storage'}
						</p>
						<button
							class="mt-5 rounded-lg bg-gradient-to-b from-accent-hi to-accent-lo px-4 py-2 text-xs font-semibold text-[#07211f] transition hover:brightness-110"
							onclick={() => goto('/c')}
						>
							Open in chat
						</button>
					</div>
				{:else if vault.needsGrant}
					<div class="mt-5 rounded-xl border border-signal/25 bg-signal/5 px-6 py-8 text-center">
						<p class="text-xs text-ink-dim">Folder access needs to be re-granted.</p>
						<button
							class="mt-4 rounded-lg bg-gradient-to-b from-signal-hi to-signal px-4 py-2 text-xs font-semibold text-[#221a05] transition hover:brightness-110"
							onclick={() => vault.grantVault()}
						>
							Restore access
						</button>
					</div>
				{:else}
					<div
						class="mt-5 flex flex-col items-center rounded-xl border border-dashed border-line-strong/70 px-6 py-8 text-center"
					>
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
								<path d="m8.5 11 3-3 3 3" />
								<path d="M11.5 8v6" />
							</svg>
						</div>
						<h2 class="mt-4 text-sm font-semibold text-ink">Connect a local folder</h2>
						<p class="mt-1.5 max-w-56 text-xs leading-relaxed text-ink-dim">
							Browse and edit text files directly from disk — nothing is copied or synced.
						</p>
						<div class="mt-5 flex flex-col gap-2">
							<button
								class="rounded-lg bg-gradient-to-b from-accent-hi to-accent-lo px-4 py-2 text-xs font-semibold text-[#07211f] transition hover:brightness-110"
								onclick={() => vault.connectDisk()}
							>
								Open folder…
							</button>
							<button
								class="rounded-lg border border-line px-4 py-2 font-mono text-[10px] text-ink-dim transition hover:text-ink"
								onclick={() => vault.connectOpfs()}
								title="Private in-browser storage; works without directory permissions"
							>
								use browser storage
							</button>
						</div>
					</div>
				{/if}
			</div>

			<!-- chat panel -->
			<div class="panel rise flex flex-col rounded-2xl p-6" style="--stagger: 2">
				<div class="flex items-center justify-between">
					<p class="microlabel">chat &middot; open webui backend</p>
				</div>

				<div class="mt-5 flex flex-1 flex-col rounded-xl border border-line bg-bg/40">
					<div class="flex flex-1 items-center justify-center px-6 py-10 text-center">
						<p class="max-w-56 text-xs leading-relaxed text-ink-dim">
							Conversations stream through the shared backend and stay in sync with the official
							Open WebUI.
						</p>
					</div>
					<div class="flex items-center justify-between gap-2 border-t border-line p-3">
						<p class="font-mono text-[10px] text-ink-faint">streaming &middot; socket.io</p>
						<button
							class="rounded-lg bg-gradient-to-b from-accent-hi to-accent-lo px-4 py-2 text-xs font-semibold text-[#07211f] transition hover:brightness-110"
							onclick={() => goto('/c')}
						>
							Start a conversation
						</button>
					</div>
				</div>
			</div>
		</div>
	</div>
</AppShell>
