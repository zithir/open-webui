import { marked } from 'marked';
import DOMPurify from 'dompurify';

marked.setOptions({
	gfm: true,
	breaks: true
});

/** Markdown -> sanitized HTML (trust boundary: model output is untrusted). */
export function renderMarkdown(content: string): string {
	const html = marked.parse(content ?? '', { async: false }) as string;
	return DOMPurify.sanitize(html, {
		ADD_ATTR: ['target'],
		FORBID_TAGS: ['style', 'iframe', 'form'],
		FORBID_ATTR: ['onerror', 'onclick', 'onload']
	});
}
