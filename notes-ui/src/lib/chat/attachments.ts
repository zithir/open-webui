import { writable } from 'svelte/store';
import { uploadFile } from '$owui/apis/files';
import { getToken } from '$ui/stores/session';
import { vault, TRUNCATION_LIMIT } from '$ui/vault/state.svelte';
import { baseName } from '$ui/vault/fs';

export type NoteAttachment = {
	id: string;
	/** Token shown in the message text (@name, deduplicated when needed) */
	display: string;
	path: string;
	mode: 'inline' | 'upload';
	/** Set when mode=upload and the upload succeeded */
	fileId?: string;
	uploading?: boolean;
};

export const attachments = writable<NoteAttachment[]>([]);

export function addAttachment(display: string, path: string, mode: 'inline' | 'upload' = 'inline'): void {
	attachments.update((list) => {
		if (list.some((item) => item.path === path)) return list;
		return [...list, { id: crypto.randomUUID(), display, path, mode }];
	});
}

export function removeAttachment(id: string): void {
	attachments.update((list) => list.filter((item) => item.id !== id));
}

export function clearAttachments(): void {
	attachments.set([]);
}

export async function setAttachmentMode(id: string, mode: 'inline' | 'upload'): Promise<void> {
	let target: NoteAttachment | undefined;
	attachments.update((list) => {
		target = list.find((item) => item.id === id);
		return list.map((item) =>
			item.id === id ? { ...item, mode, fileId: undefined, uploading: mode === 'upload' } : item
		);
	});
	if (mode !== 'upload') return;

	const token = getToken();
	if (!token || !target) {
		attachments.update((list) => list.filter((item) => item.id !== id));
		return;
	}

	try {
		const content = await vault.readForContext(target.path);
		const file = new File([content], baseName(target.path), { type: 'text/plain' });
		const uploaded = (await uploadFile(token, file)) as { id?: string };
		attachments.update((list) =>
			list.map((item) =>
				item.id === id ? { ...item, fileId: uploaded?.id, uploading: false } : item
			)
		);
	} catch (err) {
		console.error('[notes-ui] upload failed', err);
		attachments.update((list) => list.filter((item) => item.id !== id));
	}
}

/**
 * Build the inline context blocks appended to a message at send time
 * (decision: live injection with a 50k-char truncation limit).
 */
export async function buildInlineBlocks(list: NoteAttachment[]): Promise<string> {
	const blocks: string[] = [];
	for (const item of list) {
		if (item.mode !== 'inline' || item.fileId) continue;
		try {
			const content = await vault.readForContext(item.path);
			const truncated = content.length > TRUNCATION_LIMIT;
			const body = truncated ? content.slice(0, TRUNCATION_LIMIT) : content;
			// true byte size (not char count) so NoteChip can stat-compare later
			const bytes = new Blob([content]).size;
			blocks.push(
				`<attached_note path="${item.path}" bytes="${bytes}"${truncated ? ' truncated="true"' : ''}>\n${body}\n</attached_note>`
			);
		} catch (err) {
			blocks.push(`<attached_note path="${item.path}" error="read failed: ${String(err)}"></attached_note>`);
		}
	}
	return blocks.length > 0 ? '\n\n' + blocks.join('\n\n') : '';
}

/** File ids of upload-mode attachments, for the completion `files` field. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function uploadedFileRefs(list: NoteAttachment[]): any[] {
	return list
		.filter((item) => item.mode === 'upload' && item.fileId)
		.map((item) => ({ type: 'file', id: item.fileId, name: baseName(item.path) }));
}
