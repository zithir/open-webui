<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount, tick } from 'svelte';
	import { page } from '$app/stores';
	import { chats, chatsLoading, refreshChats, removeChat } from '$ui/stores/chats';
	import { onChatEvent } from '$ui/stores/socket';
	import { signOut } from '$ui/stores/session';
	import { user } from '$owui/stores';
	import LogoMark from '$ui/components/LogoMark.svelte';
	import UserChip from '$ui/components/UserChip.svelte';
	import ThemeToggle from '$ui/components/ThemeToggle.svelte';

	const version = 'v0.1.0';

	let { active = 'vault', children }: { active?: string; children: unknown } = $props();

	let chatQuery = $state('');

	const filteredChats = $derived(
		chatQuery
			? $chats.filter((chat) => (chat.title ?? '').toLowerCase().includes(chatQuery))
			: $chats
	);

	onMount(() => {
		refreshChats();

		// Backend pushes chat list / title changes after completions
		return onChatEvent((event) => {
			const type = event?.data?.type;
			if (type === 'chat:list' || type === 'chat:title') {
				refreshChats();
			}
		});
	});

	async function handleDeleteChat(event: MouseEvent, id: string) {
		event.stopPropagation();
		await removeChat(id);
		if ($page.url.pathname === `/c/${id}`) {
			await goto('/');
		}
	}

	async function handleNewChat() {
		await goto('/c', { replaceState: true });
		await tick();
	}
</script>

<div class="flex h-dvh flex-col overflow-hidden">
	<!-- top bar -->
	<header
		class="rise flex h-14 shrink-0 items-center gap-3 border-b border-line bg-bg-soft/90 px-4 backdrop-blur"
		style="--stagger: 0"
	>
		<button class="flex items-center gap-3" onclick={() => goto('/')} title="Go to overview">
			<LogoMark size={26} />
			<span class="font-mono text-[13px] font-medium tracking-tight text-ink">notes/ui</span>
			<span
				class="rounded border border-line px-1.5 py-0.5 font-mono text-[10px] text-ink-faint"
				title="notes-ui version"
			>
				{version}
			</span>
		</button>

		<div class="ml-auto flex items-center gap-3">
			<ThemeToggle />
			<UserChip user={$user} />
			<button
				type="button"
				onclick={signOut}
				title="Sign out"
				class="flex size-8 items-center justify-center rounded-md border border-line text-ink-dim transition hover:border-danger/50 hover:text-danger-hi"
			>
				<svg
					xmlns="http://www.w3.org/2000/svg"
					width="15"
					height="15"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
				>
					<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
					<polyline points="16 17 21 12 16 7" />
					<line x1="21" x2="9" y1="12" y2="12" />
				</svg>
			</button>
		</div>
	</header>

	<div class="flex min-h-0 flex-1">
		<!-- sidebar -->
		<aside
			class="rise flex w-56 shrink-0 flex-col gap-6 border-r border-line bg-bg-soft/60 p-3"
			style="--stagger: 1"
		>
			<nav class="flex flex-col gap-1">
				<button
					class="relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors {active ===
					'vault'
						? 'bg-accent/10 text-accent-hi'
						: 'text-ink-dim hover:bg-surface-overlay hover:text-ink'}"
					onclick={() => goto('/')}
				>
					{#if active === 'vault'}
						<span class="absolute top-1.5 bottom-1.5 -left-0.5 w-0.5 rounded-sm bg-accent"></span>
					{/if}
					<svg
						xmlns="http://www.w3.org/2000/svg"
						width="14"
						height="14"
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
					Vault
				</button>

				<button
					class="relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors {active ===
					'chats'
						? 'bg-accent/10 text-accent-hi'
						: 'text-ink-dim hover:bg-surface-overlay'}"
					onclick={handleNewChat}
				>
					{#if active === 'chats' && $page.url.pathname === '/c'}
						<span
							class="absolute top-1.5 bottom-1.5 -left-0.5 w-0.5 rounded-sm bg-accent"
						></span>
					{/if}
					<svg
						xmlns="http://www.w3.org/2000/svg"
						width="14"
						height="14"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
					>
						<path d="M12 5v14M5 12h14" />
					</svg>
					New chat
				</button>
			</nav>

			<nav class="flex min-h-0 flex-1 flex-col gap-1">
				<div class="flex items-center justify-between px-2 pb-1.5">
					<p class="microlabel">conversations</p>
					<span class="font-mono text-[10px] text-ink-faint">{$chats.length}</span>
				</div>

				<div class="relative">
					<input
						type="text"
						bind:value={chatQuery}
						placeholder="search"
						class="w-full rounded-md border border-line bg-bg px-2.5 py-1.5 font-mono text-[11px] text-ink placeholder:text-ink-faint focus:border-accent/50 focus:outline-none"
					/>
				</div>

				<div class="mt-1 -mr-1 min-h-0 flex-1 overflow-y-auto pr-1">
					{#if chatsLoading && $chats.length === 0}
						<p class="px-2.5 py-2 font-mono text-[10px] text-ink-faint">loading…</p>
					{:else if filteredChats.length === 0}
						<p class="px-2.5 py-2 font-mono text-[10px] text-ink-faint">
							{chatQuery ? 'no matches' : 'no conversations yet'}
						</p>
					{:else}
						{#each filteredChats as chat (chat.id)}
							<div
								class="group relative flex items-center rounded-md text-[13px] transition-colors {(
									$page.url.pathname === `/c/${chat.id}`
								)
									? 'bg-accent/10 text-accent-hi'
									: 'text-ink-dim hover:bg-surface-overlay'}"
							>
								<button
									class="min-w-0 flex-1 truncate px-2.5 py-2 text-left"
									title={chat.title}
									onclick={() => goto(`/c/${chat.id}`)}
								>
									{chat.title ?? 'Untitled'}
								</button>
								<button
									type="button"
									aria-label="Delete conversation"
									class="mr-1.5 hidden shrink-0 rounded-sm p-1 text-ink-faint hover:text-danger-hi group-hover:block"
									onclick={(e) => handleDeleteChat(e, chat.id)}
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
										<path d="M3 6h18" />
										<path d="M19 6v14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V6" />
										<path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
									</svg>
								</button>
							</div>
						{/each}
					{/if}
				</div>
			</nav>

			<div class="shrink-0 px-2 pb-1">
				<p class="microlabel !text-ink-faint/70">backend &middot; :8080</p>
				<p class="mt-1.5 flex items-center gap-1.5 font-mono text-[10px] text-ink-faint">
					<span
						class="size-1.5 rounded-full bg-accent"
						style="box-shadow: 0 0 6px color-mix(in oklab, var(--color-accent) 80%, transparent)"
					></span>
					proxy connected
				</p>
			</div>
		</aside>

		<!-- main -->
		<section class="bg-grid min-w-0 flex-1 overflow-hidden">
			{@render children()}
		</section>
	</div>
</div>
