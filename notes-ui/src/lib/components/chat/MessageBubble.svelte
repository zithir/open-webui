<script lang="ts">
	import { renderMarkdown } from '$ui/chat/markdown';
	import type { UiMessage } from '$ui/chat/messages';
	import Spinner from '$owui/components/common/Spinner.svelte';

	let { message }: { message: UiMessage } = $props();

	const rendered = $derived(
		message.role === 'assistant' && message.content ? renderMarkdown(message.content) : ''
	);
</script>

{#if message.role === 'user'}
	<div class="flex flex-col items-end">
		<div
			class="max-w-[85%] rounded-2xl rounded-br-md border border-accent/25 bg-accent/10 px-4 py-2.5 text-sm leading-relaxed text-ink whitespace-pre-wrap"
		>
			{message.content}
		</div>
	</div>
{:else}
	<div class="flex flex-col items-start">
		{#if message.model}
			<p class="microlabel mb-1.5 pl-1">{message.model}</p>
		{/if}

		<div
			class="w-full rounded-2xl rounded-bl-md border border-line bg-surface/70 px-4 py-3 text-sm leading-relaxed"
		>
			{#if message.error}
				<div
					class="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2.5 text-xs text-danger-hi"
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
