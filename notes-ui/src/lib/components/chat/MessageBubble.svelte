<script lang="ts">
	import { renderMarkdown } from '$ui/chat/markdown';
	import { parseMessageSegments } from '$ui/chat/messages';
	import type { UiMessage } from '$ui/chat/messages';
	import Spinner from '$owui/components/common/Spinner.svelte';
	import NoteChip from '$ui/components/chat/NoteChip.svelte';

	let { message }: { message: UiMessage } = $props();

	const rendered = $derived(
		message.role === 'assistant' && message.content ? renderMarkdown(message.content) : ''
	);

	const segments = $derived(message.role === 'user' ? parseMessageSegments(message.content) : []);
</script>

{#if message.role === 'user'}
	<div class="flex flex-col items-end">
		<div
			class="max-w-[85%] rounded-lg rounded-br-sm border border-accent/25 bg-accent/10 px-4 py-2.5 text-sm leading-relaxed text-ink"
		>
			{#each segments as segment, index (index)}
				{#if segment.type === 'text'}
					<span class="whitespace-pre-wrap">{segment.value}</span>
				{:else}
					<NoteChip note={segment} />
				{/if}
			{/each}
		</div>
	</div>
{:else}
	<div class="flex flex-col items-start">
		{#if message.model}
			<p class="microlabel mb-1.5 pl-1">{message.model}</p>
		{/if}

		<div
			class="w-full rounded-lg rounded-bl-sm border border-line bg-surface/70 px-4 py-3 text-sm leading-relaxed"
		>
			{#if message.error}
				<div
					class="rounded-md border border-danger/40 bg-danger/10 px-3 py-2.5 text-xs text-danger-hi"
				>
					{message.error}
				</div>
			{:else if message.content}
				<div class="md-body">
					<!-- model output is sanitized in renderMarkdown() -->
					{@html rendered}
				</div>
			{:else if !message.done}
				<div class="flex items-center gap-2 py-1 text-accent">
					<Spinner className="size-3.5" />
					<span class="font-mono text-[10px] tracking-wider text-ink-faint uppercase"
						>thinking</span
					>
				</div>
			{:else}
				<span class="text-xs text-ink-faint">(empty response)</span>
			{/if}
		</div>
	</div>
{/if}
