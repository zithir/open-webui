import { get } from 'svelte/store';
import { io } from 'socket.io-client';
import { socket as owuiSocket, socketConnected } from '$owui/stores';

/**
 * Socket event envelope pushed by the backend (same protocol the original UI uses):
 * { chat_id, message_id, data: { type, data } }
 */
export type ChatEventEnvelope = {
	chat_id: string;
	message_id?: string;
	data: { type: string; data?: unknown };
};

type ChatEventListener = (event: ChatEventEnvelope) => void;

const listeners = new Set<ChatEventListener>();

export async function initSocket(token: string): Promise<void> {
	if (get(owuiSocket)) return;

	// Match the backend's engine.io transport configuration: when the server is
	// started with ENABLE_WEBSOCKET_SUPPORT it accepts `websocket` only and
	// rejects every polling request with 400 "Invalid transport".
	let enableWebsocket = true;
	try {
		const res = await fetch('/api/config');
		if (res.ok) {
			const config = await res.json();
			enableWebsocket = config?.features?.enable_websocket ?? true;
		}
	} catch {
		// keep the default
	}

	let failures = 0;
	let maxFailures = 3;

	const _socket = io(undefined, {
		reconnection: true,
		reconnectionDelay: 1000,
		reconnectionDelayMax: 5000,
		randomizationFactor: 0.5,
		path: '/ws/socket.io',
		transports: enableWebsocket ? ['websocket'] : ['polling', 'websocket'],
		auth: { token }
	});
	owuiSocket.set(_socket);

	_socket.on('connect', () => {
		socketConnected.set(true);
		failures = 0;
		_socket.emit('user-join', { auth: { token } });
	});

	_socket.on('disconnect', () => {
		socketConnected.set(false);
	});

	_socket.on('connect_error', (err) => {
		// After a few failures (e.g. backend without socket.io), stop retrying.
		// Chat streaming then falls back to the HTTP SSE path.
		failures += 1;
		if (failures >= maxFailures) {
			_socket.disconnect();
			owuiSocket.set(null);
			console.debug('[notes-ui] socket unavailable, continuing without it');
			return;
		}
		console.debug('[notes-ui] socket connect_error', err?.message);
	});

	// Fan out backend chat events to subscribed components.
	_socket.on('events', (event: ChatEventEnvelope) => {
		listeners.forEach((listener) => listener(event));
	});
}

export function closeSocket(): void {
	const _socket = get(owuiSocket);
	_socket?.disconnect();
	owuiSocket.set(null);
	socketConnected.set(false);
	listeners.clear();
}

export function onChatEvent(listener: ChatEventListener): () => void {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

export function getSocketId(): string | null {
	return get(owuiSocket)?.id ?? null;
}
