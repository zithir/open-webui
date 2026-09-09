<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { EventSourceParserStream } from 'eventsource-parser/stream';
	import { getToken } from '$ui/stores/session';
	import { getChatById } from '$owui/apis/chats';
	import { refreshChats } from '$ui/stores/chats';
	import { models, defaultModelId } from '$ui/stores/models';
	import { getSocketId, onChatEvent, type ChatEventEnvelope } from '$ui/stores/socket';
	import { postChatCompletion, stopChatTasks } from '$ui/chat/completion';
	import { flattenServerChat, toOpenAIMessages, type UiMessage } from '$ui/chat/messages';
	import {
		attachments,
		buildInlineBlocks,
		uploadedFileRefs,
		clearAttachments
	} from '$ui/chat/attachments';
	import ModelPicker from '$ui/components/chat/ModelPicker.svelte';
	import MessageBubble from '$ui/components/chat/MessageBubble.svelte';
	import ChatComposer from '$ui/components/chat/ChatComposer.svelte';
	import Spinner from '$owui/components/common/Spinner.svelte';
	import { vault } from '$ui/vault/state.svelte';

	let { chatId = null }: { chatId?: string | null } = $props();

	let currentChatId = $state<string | null>(null);
	let messages = $state<UiMessage[]>([]);
	let modelId = $state('');
	let loading = $state(!!chatId);
	let loadError = $state('');
	let generating = $state(false);

	let listEl: HTMLDivElement | undefined = $state();
	let stickToBottom = $state(true);
	let unsubscribeEvents: (() => void) | null = null;

	onMount(() => {
		unsubscribeEvents = onChatEvent(handleEvent);
		return () => {
			unsubscribeEvents?.();
			unsubscribeEvents = null;
		};
	});

	// SvelteKit reuses this component across /c/[id] navigations, so onMount
	// alone won't fire again — reload whenever the routed chat id changes.
	$effect(() => {
		if (chatId && chatId !== currentChatId) {
			currentChatId = chatId;
			generating = false;
			loadChat(chatId);
		}
	});

	// Auto-select the user's default model once the list arrives (and none is set yet)
	const pickInitialModel = () => {
		const def = $defaultModelId;
		return def && $models.some((m) => m.id === def) ? def : ($models.at(0)?.id ?? '');
	};

	$effect(() => {
		if (!modelId && $models.length > 0) {
			modelId = pickInitialModel();
		}
	});

	// Auto-scroll while near the bottom
	$effect(() => {
		void messages.length;
		void messages.at(-1)?.content.length;
		if (stickToBottom) {
			scrollToBottom();
		}
	});

	function handleScroll() {
		if (!listEl) return;
		stickToBottom = listEl.scrollHeight - listEl.scrollTop - listEl.clientHeight < 80;
	}

	function scrollToBottom() {
		tick().then(() => {
			if (listEl) listEl.scrollTop = listEl.scrollHeight;
		});
	}

	async function loadChat(id: string) {
		loading = true;
		loadError = '';
		try {
			const chat = await getChatById(getToken()!, id);
			messages = flattenServerChat(chat);
			const chatModels = (chat as { chat?: { models?: string[] } })?.chat?.models ?? [];
			if (chatModels.length > 0 && !$models.some((m) => m.id === chatModels[0])) {
				modelId = chatModels[0];
			}
			if (!modelId) {
				modelId = pickInitialModel();
			}
			stickToBottom = true;
			scrollToBottom();
		} catch {
			loadError = 'Conversation not found.';
		} finally {
			loading = false;
		}
	}

	function handleEvent(event: ChatEventEnvelope) {
		// Newer backends emit `response:completion` (Responses-API streaming);
		// older ones emit `chat:completion` (OpenAI-style chunks).
		const type = event?.data?.type;
		if (type !== 'response:completion' && type !== 'chat:completion') return;

		// Adopt the chat id the backend assigned to a brand-new chat
		if (!currentChatId && event.chat_id) {
			adoptChat(event.chat_id);
		}
		if (currentChatId && event.chat_id !== currentChatId) return;

		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		const data = (event?.data?.data ?? {}) as any;
		const assistant = messages.at(-1);
		if (!assistant || assistant.role !== 'assistant' || (data.id && data.id !== assistant.id)) {
			return;
		}

		applyCompletionUpdate(assistant, data);
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	function applyCompletionUpdate(assistant: UiMessage, data: any) {
		if (data.error) {
			assistant.error =
				data.error?.detail ?? data.error?.message ?? String(data.error ?? 'Request failed');
			assistant.done = true;
			generating = false;
			return;
		}

		// Responses-API-aligned output (the backend's final completion event):
		// replace the accumulated text with the canonical output message text.
		if (Array.isArray(data.output)) {
			const text = outputText(data.output);
			if (text) assistant.content = text;
		}

		// Responses-API streamed deltas: { type: 'response.output_text.delta', delta }
		if (data.type === 'response.output_text.delta') {
			const value = data.delta ?? '';
			if (!(assistant.content === '' && value === '\n')) {
				assistant.content += value;
			}
		}

		if (data.choices) {
			if (data.choices[0]?.message?.content) {
				assistant.content += data.choices[0].message.content;
			} else {
				const delta = data.choices?.[0]?.delta?.content ?? '';
				if (delta && !(assistant.content === '' && delta === '\n')) {
					assistant.content += delta;
				}
			}
		}

		if (typeof data.content === 'string') {
			assistant.content = data.content;
		}

		if (data.usage) {
			assistant.usage = data.usage;
		}

		if (data.done) {
			assistant.done = true;
			generating = false;
			refreshChats();
		}
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	function outputText(output: any[]): string {
		return (output ?? [])
			.filter((item) => item?.type === 'message')
			.map((item) =>
				(item?.content ?? [])
					// eslint-disable-next-line @typescript-eslint/no-explicit-any
					.map((part: any) => (part?.text == null ? '' : String(part.text)))
					.join('')
			)
			.filter((text) => text.trim())
			.join('\n');
	}

	async function handleSend(content: string) {
		const token = getToken();
		if (!token) return;

		if (!modelId) {
			const first = $models.at(0);
			if (first) {
				modelId = first.id;
			} else {
				return;
			}
		}

		const priorMessages = messages;

		// Live-read attached notes and append context blocks to the message
		const attachmentList = $attachments;
		const inlineBlocks = await buildInlineBlocks(attachmentList);
		const fileRefs = uploadedFileRefs(attachmentList);
		const fullContent = content + inlineBlocks;

		const userMessage: UiMessage = {
			id: crypto.randomUUID(),
			role: 'user',
			content: fullContent,
			done: true,
			timestamp: Date.now()
		};
		const assistantMessage: UiMessage = {
			id: crypto.randomUUID(),
			role: 'assistant',
			content: '',
			model: modelId,
			done: false,
			timestamp: Date.now()
		};

		messages = [...messages, userMessage, assistantMessage];

		// Grab the reactive (proxied) references — mutating the raw objects
		// would not update the UI.
		const assistant = messages.at(-1)!;
		generating = true;
		stickToBottom = true;

		const prevAssistantId = priorMessages.length > 0 ? priorMessages.at(-1)!.id : null;
		const socketId = getSocketId();

		try {
			const res = await postChatCompletion(token, {
				stream: true,
				model: modelId,
				messages: toOpenAIMessages([...priorMessages, userMessage]),
				id: assistant.id,
				parent_id: prevAssistantId,
				...(fileRefs.length > 0 ? { files: fileRefs } : {}),
				...(currentChatId ? { chat_id: currentChatId } : {}),
				...(socketId ? { session_id: socketId } : {}),
				user_message: {
					id: userMessage.id,
					parentId: prevAssistantId,
					role: 'user',
					content: fullContent
				},
				background_tasks: {
					title_generation: true,
					tags_generation: false,
					follow_up_generation: false
				}
			});

			const contentType = res.headers.get('content-type') ?? '';
			if (contentType.includes('text/event-stream')) {
				// No socket session: the SSE stream arrives over the HTTP response
				await consumeSseResponse(res, assistant);
			} else {
				const ack = await res.json();
				if (ack?.chat_id && !currentChatId) {
					adoptChat(ack.chat_id);
				}
			}
			clearAttachments();
		} catch (err) {
			assistant.error = errToString(err);
			assistant.done = true;
			generating = false;
		}
	}

	async function consumeSseResponse(res: Response, assistant: UiMessage) {
		if (!res.body) return;
		const reader = res.body
			.pipeThrough(new TextDecoderStream())
			.pipeThrough(new EventSourceParserStream())
			.getReader();

		while (true) {
			const { value, done } = await reader.read();
			if (value === undefined) break;
			const data = value?.data;
			if (!data) continue;
			if (data.startsWith('[DONE]')) break;

			try {
				// eslint-disable-next-line @typescript-eslint/no-explicit-any
				const payload = JSON.parse(data) as any;
				if (payload?.chat_id && !currentChatId) {
					adoptChat(payload.chat_id);
				}
				applyCompletionUpdate(assistant, payload);
				if (payload.done || payload.error) break;
			} catch {
				// ignore malformed chunks
			}
		}
	}

	function adoptChat(id: string) {
		currentChatId = id;
		history.replaceState(history.state, '', `/c/${id}`);
		refreshChats();
	}

	async function handleStop() {
		const assistant = messages.at(-1);
		if (assistant && !assistant.done) {
			assistant.done = true;
		}
		generating = false;
		if (currentChatId) {
			await stopChatTasks(getToken()!, currentChatId);
		}
		refreshChats();
	}

	function errToString(err: unknown): string {
		if (typeof err === 'string') return err;
		const detail = (err as { detail?: unknown })?.detail;
		if (typeof detail === 'string') return detail;
		const message = (err as { message?: unknown })?.message;
		if (typeof message === 'string') return message;
		return 'Chat completion failed';
	}

	const composerDisabled = $derived(loading || $models.length === 0);
	const empty = $derived(messages.length === 0 && !loading && !loadError);
</script>

<div class="flex h-full min-h-0 flex-col">
	<div class="panel rise flex min-h-0 flex-1 flex-col overflow-hidden">
		<!-- header · h-14 matches the pane header and top bar; extra right
		     padding when the pane toggle floats over it -->
		<div
			class="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line px-5 transition-[padding] duration-200 ease-out"
			class:pr-11={vault.paneCollapsed}
		>
			<div class="flex items-center gap-3">
				<p class="microlabel">{currentChatId ? 'conversation' : 'new conversation'}</p>
				{#if currentChatId}
					<span class="font-mono text-[10px] text-ink-faint">{currentChatId.slice(0, 8)}</span>
				{/if}
			</div>
			<ModelPicker bind:value={modelId} disabled={generating} />
		</div>

		<!-- messages -->
		<div class="min-h-0 flex-1 overflow-y-auto px-5" bind:this={listEl} onscroll={handleScroll}>
			{#if loading}
				<div class="flex h-full items-center justify-center">
					<Spinner className="size-5 text-accent" />
				</div>
			{:else if loadError}
				<div class="flex h-full flex-col items-center justify-center gap-3">
					<p class="text-sm text-ink-dim">{loadError}</p>
					<button
						class="btn-secondary px-3 py-1.5 font-mono text-[11px]"
						onclick={() => goto('/c')}
					>
						start a new conversation
					</button>
				</div>
			{:else if empty}
				<div class="flex h-full flex-col items-center justify-center gap-4 text-center">
					<p class="microlabel">new conversation</p>
					<h2 class="text-xl font-semibold tracking-tight">Ask anything</h2>
					{#if $models.length === 0}
						<p class="max-w-xs text-xs leading-relaxed text-ink-dim">
							No models available on this backend yet. Configure providers in the official Open
							WebUI, then come back.
						</p>
					{/if}
				</div>
			{:else}
				<div class="mx-auto flex max-w-3xl flex-col gap-5 py-5">
					{#each messages as message (message.id)}
						<MessageBubble {message} />
					{/each}
				</div>
			{/if}
		</div>

		<!-- composer -->
		<div class="shrink-0 border-t border-line px-5 pb-4 pt-4">
			<ChatComposer
				onSend={handleSend}
				onStop={handleStop}
				{generating}
				disabled={composerDisabled}
				placeholder={$models.length === 0 ? 'No models available' : 'Message a model…'}
			/>
		</div>
	</div>
</div>
