<script lang="ts">
	let { size = 32 } = $props();
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 32 32"
	fill="none"
	xmlns="http://www.w3.org/2000/svg"
	aria-hidden="true"
>
	<rect
		x="1.5"
		y="1.5"
		width="29"
		height="29"
		rx="6"
		fill="var(--color-surface)"
		stroke="var(--color-accent)"
		stroke-width="1.5"
	/>
	<path d="M10 22V10.5" stroke="var(--color-accent)" stroke-width="2" stroke-linecap="round" />
	<path
		d="M10 10.5h9a4 4 0 0 1 4 4V22"
		stroke="var(--color-accent)"
		stroke-width="2"
		stroke-linecap="round"
		fill="none"
	/>
	<circle cx="23" cy="22" r="1.6" fill="var(--color-signal)" />
</svg>
