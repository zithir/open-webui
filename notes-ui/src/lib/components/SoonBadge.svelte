<script lang="ts">
	let { label = 'soon' }: { label?: string } = $props();
</script>

<span
	class="rounded-sm border border-signal/30 bg-signal/10 px-1.5 py-0.5 font-mono text-[9px] tracking-[0.12em] text-signal-hi uppercase"
>
	{label}
</span>
