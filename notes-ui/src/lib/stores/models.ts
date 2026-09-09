import { writable } from 'svelte/store';
import { getToken } from '$ui/stores/session';

export type ChatModel = {
	id: string;
	name: string;
	info?: { meta?: { capabilities?: Record<string, unknown> } };
};

export const models = writable<ChatModel[]>([]);
export const modelsLoading = writable(false);
/** Mirrors the user's open-webui default model (ui.settings.models[0]). */
export const defaultModelId = writable('');

async function fetchUserSettings(token: string): Promise<Record<string, unknown> | null> {
	const res = await fetch('/api/v1/users/user/settings?raw=true', {
		method: 'GET',
		headers: {
			Accept: 'application/json',
			'Content-Type': 'application/json',
			Authorization: `Bearer ${token}`
		}
	});
	return res.ok ? await res.json() : null;
}

export async function refreshModels(): Promise<void> {
	const token = getToken();
	if (!token) return;
	modelsLoading.set(true);
	try {
		const [res] = await Promise.all([
			fetch('/api/models', {
				method: 'GET',
				headers: {
					Accept: 'application/json',
					'Content-Type': 'application/json',
					Authorization: `Bearer ${token}`
				}
			}),
			// Best effort — picker only, failure just means "no default known"
			fetchUserSettings(token)
				.then((settings) => {
					const ui = settings?.ui as { models?: string[] } | undefined;
					defaultModelId.set(ui?.models?.[0] ?? '');
				})
				.catch(() => {})
		]);
		const payload = res.ok ? await res.json() : null;
		// The backend wraps the list in an OpenAI-style envelope ({ data: [...] })
		models.set(Array.isArray(payload) ? payload : (payload?.data ?? []));
	} catch {
		models.set([]);
	} finally {
		modelsLoading.set(false);
	}
}

/**
 * Persists the user's default model in open-webui (user settings `ui.models`),
 * so it applies in the official UI too. Pass `null` to unset it.
 */
export async function setDefaultModel(modelId: string | null): Promise<boolean> {
	const token = getToken();
	if (!token) return false;
	try {
		// The update endpoint replaces the whole `ui` object, so merge with the
		// raw settings first instead of sending a partial patch.
		const settings = await fetchUserSettings(token);
		const ui = {
			...((settings?.ui as Record<string, unknown> | undefined) ?? {}),
			models: modelId ? [modelId] : []
		};
		const res = await fetch('/api/v1/users/user/settings/update', {
			method: 'POST',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
				Authorization: `Bearer ${token}`
			},
			body: JSON.stringify({ ui })
		});
		if (!res.ok) return false;
		defaultModelId.set(modelId ? modelId : '');
		return true;
	} catch {
		return false;
	}
}
