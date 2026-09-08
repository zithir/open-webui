import { writable } from 'svelte/store';
import { deleteChatById, getChatList } from '$owui/apis/chats';
import { getToken } from '$ui/stores/session';

export type ChatListItem = {
	id: string;
	title: string;
	updated_at?: number | string;
	pinned?: boolean;
};

export const chats = writable<ChatListItem[]>([]);
export const chatsLoading = writable(false);

export async function refreshChats(): Promise<void> {
	const token = getToken();
	if (!token) return;
	chatsLoading.set(true);
	try {
		const list = (await getChatList(token)) as ChatListItem[];
		chats.set(list ?? []);
	} catch {
		// keep the previous list on failure
	} finally {
		chatsLoading.set(false);
	}
}

export async function removeChat(id: string): Promise<void> {
	const token = getToken();
	if (!token) return;
	try {
		await deleteChatById(token, id);
	} finally {
		refreshChats();
	}
}
