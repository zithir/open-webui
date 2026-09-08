<script lang="ts">
	import { goto } from '$app/navigation';
	import { getAuthFeatures, signIn, signUp } from '$ui/stores/session';
	import LogoMark from '$ui/components/LogoMark.svelte';
	import Spinner from '$owui/components/common/Spinner.svelte';

	type Mode = 'signin' | 'signup';

	let { data } = $props();

	let mode = $state<Mode>('signin');
	let name = $state('');
	let email = $state('');
	let password = $state('');
	let busy = $state(false);
	let error = $state('');

	const signupEnabled = $derived(data?.features?.signupEnabled ?? false);

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		busy = true;
		error = '';
		const result =
			mode === 'signin'
				? await signIn(email.trim(), password)
				: await signUp(name.trim(), email.trim(), password);
		if (result.ok) {
			await goto('/', { replaceState: true });
		} else {
			error = result.error;
			busy = false;
		}
	}

	function switchMode(target: Mode) {
		mode = target;
		error = '';
	}
</script>

<svelte:head>
	<title>Sign in · notes/ui</title>
</svelte:head>

<main class="bg-grid glow-ambient flex min-h-dvh items-center justify-center p-6">
	<div class="panel rise w-full max-w-sm rounded-2xl p-8 shadow-[0_24px_80px_-24px_rgba(0,0,0,0.6)]">
		<div class="flex items-center gap-3">
			<LogoMark size={38} />
			<div class="flex flex-col">
				<span class="font-mono text-sm font-medium tracking-tight text-ink">notes/ui</span>
				<span class="microlabel mt-1">open webui client</span>
			</div>
		</div>

		<h1 class="mt-7 text-lg font-semibold tracking-tight">
			{mode === 'signin' ? 'Sign in' : 'Create account'}
		</h1>

		{#if mode === 'signup' && !signupEnabled}
			<p class="mt-4 rounded-lg border border-signal/40 bg-signal/10 px-3 py-2.5 text-xs text-signal-hi">
				Account creation is disabled on this backend.
			</p>
		{:else}
			<form class="mt-5 space-y-3.5" onsubmit={handleSubmit}>
				{#if mode === 'signup'}
					<label class="block">
						<span class="microlabel">name</span>
						<input
							type="text"
							bind:value={name}
							required
							autocomplete="name"
							placeholder="Ada Lovelace"
							class="mt-1.5 w-full rounded-lg border border-line bg-bg px-3 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-accent/60 focus:ring-2 focus:ring-accent/20 focus:outline-none"
						/>
					</label>
				{/if}

				<label class="block">
					<span class="microlabel">email</span>
					<input
						type="email"
						bind:value={email}
						required
						autocomplete="email"
						placeholder="you@example.com"
						class="mt-1.5 w-full rounded-lg border border-line bg-bg px-3 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-accent/60 focus:ring-2 focus:ring-accent/20 focus:outline-none"
					/>
				</label>

				<label class="block">
					<span class="microlabel">password</span>
					<input
						type="password"
						bind:value={password}
						required
						autocomplete={mode === 'signup' ? 'new-password' : 'current-password'}
						placeholder="••••••••"
						class="mt-1.5 w-full rounded-lg border border-line bg-bg px-3 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-accent/60 focus:ring-2 focus:ring-accent/20 focus:outline-none"
					/>
				</label>

				{#if error}
					<p
						class="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2.5 text-xs text-danger-hi"
					>
						{error}
					</p>
				{/if}

				<button
					type="submit"
					disabled={busy}
					class="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-accent-hi to-accent-lo py-2.5 text-sm font-semibold text-[#07211f] transition hover:brightness-110 focus:ring-2 focus:ring-accent/40 focus:outline-none disabled:opacity-60"
				>
					{#if busy}
						<Spinner className="size-4" />
						<span>connecting…</span>
					{:else}
						<span>{mode === 'signin' ? 'Sign in' : 'Create account'}</span>
					{/if}
				</button>
			</form>
		{/if}

		<div class="mt-5 flex items-center justify-between border-t border-line pt-4">
			<p class="font-mono text-[10px] tracking-wide text-ink-faint">
				{mode === 'signin' ? 'POST /api/v1/auths/signin' : 'POST /api/v1/auths/signup'} &middot;
				:8080
			</p>
			{#if mode === 'signin' && signupEnabled}
				<button
					type="button"
					onclick={() => switchMode('signup')}
					class="font-mono text-[10px] tracking-wide text-accent transition hover:text-accent-hi"
				>
					create account
				</button>
			{:else if mode === 'signup'}
				<button
					type="button"
					onclick={() => switchMode('signin')}
					class="font-mono text-[10px] tracking-wide text-accent transition hover:text-accent-hi"
				>
					back to sign in
				</button>
			{/if}
		</div>
	</div>
</main>
