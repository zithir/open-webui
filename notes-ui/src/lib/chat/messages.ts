/**
 * Message shape used across notes-ui's chat UI. Deliberately simple — the
 * backend owns chat persistence; notes-ui only mirrors what it renders.
 */
export type UiMessage = {
	id: string;
	role: 'user' | 'assistant' | 'system';
	content: string;
	model?: string;
	done: boolean;
	error?: string | null;
	usage?: Record<string, unknown> | null;
	timestamp?: number;
};

/** Flat server chat document (`/api/v1/chats/{id}`) into an ordered message list. */
export function flattenServerChat(chat: unknown): UiMessage[] {
	const inner = (chat as { chat?: ServerChatInner } | null)?.chat ?? {};

	// The history tree is the authoritative structure the backend maintains.
	// `chat.messages` can be stale/partial (e.g. only the first turn), so prefer
	// the tree and fall back to the flat list only when no history exists.
	const history = inner.history;
	if (history?.currentId && history?.messages) {
		const list: ServerMessage[] = [];
		let cursor: string | null = history.currentId;
		while (cursor && history.messages[cursor]) {
			list.unshift(history.messages[cursor]);
			cursor = history.messages[cursor].parentId ?? null;
		}
		if (list.length > 0) {
			return list.map(normalizeMessage);
		}
	}

	if (Array.isArray(inner.messages) && inner.messages.length > 0) {
		return inner.messages.map(normalizeMessage);
	}
	return [];
}

type ServerChatInner = {
	messages?: ServerMessage[];
	history?: { currentId?: string | null; messages?: Record<string, ServerMessage> } | null;
};

type ServerMessage = {
	id?: string;
	role?: 'user' | 'assistant' | 'system';
	content?: string;
	model?: string;
	parentId?: string | null;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	[key: string]: any;
};

function normalizeMessage(message: ServerMessage): UiMessage {
	return {
		id: message.id ?? crypto.randomUUID(),
		role: message.role ?? 'assistant',
		content: typeof message.content === 'string' ? message.content : '',
		model: message.model,
		done: message.done !== false,
		error: message.error?.content ?? null,
		timestamp: message.timestamp
	};
}

/** Convert UI messages to the OpenAI wire format (what /api/chat/completions expects). */
export function toOpenAIMessages(messages: UiMessage[]): { role: string; content: string }[] {
	return messages
		.filter(
			(message) =>
				(message.role === 'user' || message.role === 'assistant' || message.role === 'system') &&
				(message.content.trim() !== '' || message.role !== 'assistant')
		)
		.map((message) => ({ role: message.role, content: message.content }));
}
