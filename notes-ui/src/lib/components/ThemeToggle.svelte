<script lang="ts">
	import { theme, type ThemeChoice } from '$ui/stores/theme.svelte';

	const options: { value: ThemeChoice; label: string; icon: string }[] = [
		{ value: 'system', label: 'Follow system theme', icon: 'M9 3H4a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1h-5M8 21h8m-4-7v7' },
		{ value: 'light', label: 'Light theme', icon: 'M12 3v1.5m0 15V21m9-9h-1.5M4.5 12H3m14.95-5.95-1.06 1.06M7.11 16.89l-1.06 1.06m11.9 0-1.06-1.06M7.11 7.11 6.05 6.05M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z' },
		{ value: 'dark', label: 'Dark theme', icon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z' }
	];
</script>

<div
	class="flex shrink-0 items-center gap-0.5 rounded-md border border-line bg-bg p-0.5"
	role="group"
	aria-label="Theme"
>
	{#each options as option (option.value)}
		<button
			type="button"
			title={option.label}
			aria-label={option.label}
			aria-pressed={theme.choice === option.value}
			class="flex size-6 items-center justify-center rounded-sm transition-colors {theme.choice ===
			option.value
				? 'bg-surface-raised text-accent'
				: 'text-ink-faint hover:text-ink'}"
			onclick={() => theme.set(option.value)}
		>
			<svg
				xmlns="http://www.w3.org/2000/svg"
				width="13"
				height="13"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="1.75"
				stroke-linecap="round"
				stroke-linejoin="round"
			>
				<path d={option.icon} />
			</svg>
		</button>
	{/each}
</div>
