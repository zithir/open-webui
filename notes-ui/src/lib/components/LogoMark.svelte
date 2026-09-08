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
	<defs>
		<linearGradient id="notes-ui-mark" x1="0" y1="0" x2="1" y2="1">
			<stop offset="0" stop-color="#74ded3" />
			<stop offset="1" stop-color="#2b9d93" />
		</linearGradient>
	</defs>
	<rect
		x="1.5"
		y="1.5"
		width="29"
		height="29"
		rx="8"
		fill="#0d1118"
		stroke="url(#notes-ui-mark)"
		stroke-width="1.5"
	/>
	<path d="M10 22V10.5" stroke="url(#notes-ui-mark)" stroke-width="2" stroke-linecap="round" />
	<path
		d="M10 10.5h9a4 4 0 0 1 4 4V22"
		stroke="url(#notes-ui-mark)"
		stroke-width="2"
		stroke-linecap="round"
		fill="none"
	/>
	<circle cx="23" cy="22" r="1.6" fill="#d9a555" />
</svg>
