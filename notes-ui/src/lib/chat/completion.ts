/**
 * POST /api/chat/completions — the backend runs the full pipeline (persistence,
 * title generation) server-side. Two response modes:
 * - socket mode (session_id set): final JSON ack, e.g. { chat_id }
 * - no socket: the response body itself is an SSE stream
 */
export async function postChatCompletion(
	token: string,
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	body: Record<string, any>
): Promise<Response> {
	const res = await fetch('/api/chat/completions', {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			Authorization: `Bearer ${token}`
		},
		credentials: 'include',
		body: JSON.stringify(body)
	});

	if (!res.ok) {
		const json = await res.json().catch(() => ({}));
		throw json?.detail ?? json ?? 'Chat completion failed';
	}
	return res;
}

/** Mirrors `stopTasksByChatId` from the original apis barrel (tiny wrapper). */
export async function stopChatTasks(token: string, chatId: string): Promise<void> {
	try {
		await fetch(`/api/tasks/chat/${encodeURIComponent(chatId)}/stop`, {
			method: 'POST',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
				Authorization: `Bearer ${token}`
			}
		});
	} catch {
		// best effort
	}
}
