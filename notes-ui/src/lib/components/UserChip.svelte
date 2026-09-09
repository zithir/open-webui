<script lang="ts">
	type User = {
		name: string;
		email?: string;
		role?: string;
	};

	let { user }: { user: User | undefined } = $props();

	const initials = $derived(
		(user?.name ?? '?')
			.split(' ')
			.map((part) => part[0])
			.filter(Boolean)
			.slice(0, 2)
			.join('')
			.toUpperCase()
	);
</script>

<div
	class="flex items-center gap-2.5 rounded-md border border-line bg-bg-soft/60 py-1 pr-3.5 pl-1"
	title={user?.email}
>
	<span
		class="flex size-7 items-center justify-center rounded-sm border border-accent/40 bg-accent/10 font-mono text-[11px] font-medium text-accent-hi"
	>
		{initials}
	</span>
	<span class="flex flex-col leading-none">
		<span class="text-[13px] font-medium text-ink">{user?.name}</span>
		<span class="mt-0.5 font-mono text-[10px] tracking-wider text-ink-faint uppercase">
			{user?.role ?? 'user'}
		</span>
	</span>
</div>
