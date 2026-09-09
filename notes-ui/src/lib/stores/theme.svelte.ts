export type ThemeChoice = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'notes-ui.theme';

function readStored(): ThemeChoice {
	try {
		const value = localStorage.getItem(STORAGE_KEY);
		if (value === 'light' || value === 'dark' || value === 'system') return value;
	} catch {
		/* storage unavailable — fall through */
	}
	return 'system';
}

function systemTheme(): ResolvedTheme {
	return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function apply(resolved: ResolvedTheme) {
	const root = document.documentElement;
	root.dataset.theme = resolved;
	root.style.colorScheme = resolved;
	root.style.background = resolved === 'dark' ? '#0a0d12' : '#f2f4f6';
	document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'dark' ? '#0a0d12' : '#f2f4f6');
}

let choice = $state<ThemeChoice>('system');
let system = $state<ResolvedTheme>('dark');
let initialized = false;

export const theme = {
	/** Persisted preference: 'light' | 'dark' | 'system' */
	get choice() {
		return choice;
	},
	/** Effective theme after resolving `system` against the OS setting */
	get resolved(): ResolvedTheme {
		return choice === 'system' ? system : choice;
	},
	/** Wire up storage + media queries; call once from the root layout */
	init() {
		if (initialized) return;
		initialized = true;
		choice = readStored();
		system = systemTheme();
		apply(theme.resolved);

		const media = window.matchMedia('(prefers-color-scheme: dark)');
		media.addEventListener('change', (event) => {
			system = event.matches ? 'dark' : 'light';
			if (choice === 'system') apply(theme.resolved);
		});
	},
	set(next: ThemeChoice) {
		choice = next;
		try {
			localStorage.setItem(STORAGE_KEY, next);
		} catch {
			/* private mode — theme applies for this session only */
		}
		if (next === 'system') system = systemTheme();
		apply(theme.resolved);
	}
};
