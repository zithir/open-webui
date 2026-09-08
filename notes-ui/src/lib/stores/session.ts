import { goto } from '$app/navigation';
import { user } from '$owui/stores';
import { getSessionUser, userSignIn, userSignUp, userSignOut } from '$owui/apis/auths';

const TOKEN_KEY = 'token';

type SessionUser = NonNullable<Parameters<typeof user.set>[0]>;

export function getToken(): string | null {
	return localStorage.getItem(TOKEN_KEY);
}

export function clearToken(): void {
	localStorage.removeItem(TOKEN_KEY);
	user.set(undefined);
}

/** Validates the stored token against the backend and hydrates the shared user store. */
export async function loadSession(): Promise<boolean> {
	const token = getToken();
	if (!token) return false;
	try {
		const sessionUser = (await getSessionUser(token)) as SessionUser;
		user.set(sessionUser);
		return true;
	} catch {
		clearToken();
		return false;
	}
}

/** Public backend feature flags (no auth required). */
export async function getAuthFeatures(): Promise<{ signupEnabled: boolean; loginForm: boolean }> {
	try {
		const res = await fetch('/api/config', { credentials: 'include' });
		const config = await res.json();
		return {
			signupEnabled: !!config?.features?.enable_signup,
			loginForm: config?.features?.enable_login_form !== false
		};
	} catch {
		return { signupEnabled: false, loginForm: true };
	}
}

export async function signIn(
	email: string,
	password: string
): Promise<{ ok: true; user: SessionUser } | { ok: false; error: string }> {
	try {
		const res = await userSignIn(email, password);
		localStorage.setItem(TOKEN_KEY, res.token);
		const sessionUser = (res.user ?? res) as SessionUser;
		user.set(sessionUser);

		// Dynamic imports keep the cycle between session <-> socket stores lazy
		const { initSocket } = await import('$ui/stores/socket');
		const { refreshChats } = await import('$ui/stores/chats');
		const { refreshModels } = await import('$ui/stores/models');
		initSocket(res.token);
		refreshChats();
		refreshModels();

		return { ok: true, user: sessionUser };
	} catch (err) {
		const error =
			typeof err === 'string' ? err : ((err as { detail?: string })?.detail ?? 'Sign-in failed');
		return { ok: false, error };
	}
}

export async function signUp(
	name: string,
	email: string,
	password: string
): Promise<{ ok: true; user: SessionUser } | { ok: false; error: string }> {
	try {
		const profileImageUrl = `${Math.floor(Math.random() * 9) + 1}.jpg`;
		const res = (await userSignUp(name, email, password, profileImageUrl)) as {
			token?: string;
			user?: SessionUser;
		};
		if (res?.token) {
			localStorage.setItem(TOKEN_KEY, res.token);
		}
		const sessionUser = (res.user ?? res) as SessionUser;
		user.set(sessionUser);

		if (res?.token) {
			const { initSocket } = await import('$ui/stores/socket');
			const { refreshChats } = await import('$ui/stores/chats');
			const { refreshModels } = await import('$ui/stores/models');
			initSocket(res.token);
			refreshChats();
			refreshModels();
		}

		return { ok: true, user: sessionUser };
	} catch (err) {
		const error =
			typeof err === 'string' ? err : ((err as { detail?: string })?.detail ?? 'Sign-up failed');
		return { ok: false, error };
	}
}

export async function signOut(): Promise<void> {
	clearToken();
	userSignOut().catch(() => {});
	const { closeSocket } = await import('$ui/stores/socket');
	closeSocket();
	await goto('/auth', { replaceState: true });
}
