import { writable } from 'svelte/store';
import { getToken } from '$ui/stores/session';

export type ChatModel = {
	id: string;
	name: string;
	info?: { meta?: { capabilities?: Record<string, unknown> } };
};

export const models = writable<ChatModel[]>([]);
export const modelsLoading = writable(false);

export async function refreshModels(): Promise<void> {
	const token = getToken();
	if (!token) return;
	modelsLoading.set(true);
	try {
		const res = await fetch('/api/models', {
			method: 'GET',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
				Authorization: `Bearer ${token}`
			}
		});
		const payload = res.ok ? await res.json() : null;
		// The backend wraps the list in an OpenAI-style envelope ({ data: [...] })
		models.set(Array.isArray(payload) ? payload : (payload?.data ?? []));
	} catch {
		models.set([]);
	} finally {
		modelsLoading.set(false);
	}
}
