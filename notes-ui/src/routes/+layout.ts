import { redirect } from '@sveltejs/kit';
import { getToken } from '$ui/stores/session';

// notes-ui is a pure SPA (adapter-static with a fallback index.html).
export const ssr = false;
export const trailingSlash = 'ignore';

export async function load({ url }) {
	const onAuth = url.pathname.startsWith('/auth');
	const token = getToken();

	if (!token && !onAuth) redirect(307, '/auth');
	if (token && onAuth) redirect(307, '/');
}
