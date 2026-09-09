<script lang="ts">
	import '@fontsource-variable/instrument-sans';
	import '@fontsource-variable/jetbrains-mono';
	import '../app.css';

	import { onMount } from 'svelte';
	import { loadSession, getToken } from '$ui/stores/session';
	import { initSocket } from '$ui/stores/socket';
	import { refreshChats } from '$ui/stores/chats';
	import { refreshModels } from '$ui/stores/models';
	import { vault } from '$ui/vault/state.svelte';
	import { seedDemoVault } from '$ui/vault/demo';
	import { theme } from '$ui/stores/theme.svelte';

	let { children } = $props();

	onMount(async () => {
		theme.init();

		// loadSession hydrates the shared user store from the stored token
		const hasSession = await loadSession();
		if (hasSession) {
			const token = getToken();
			if (token) {
				initSocket(token);
			}
			refreshChats();
			refreshModels();
		}

		// Restore the last-used notes folder (no-op when none remembered)
		const restored = await vault.restoreVault();
		if (!restored) {
			// OPFS vault persists across reloads — reconnect if previously used
			if (localStorage.getItem('notes-ui.opfsConnected') === 'true') {
				await vault.connectOpfs();
			}
		}
		vault.restoreOpenFile();

		if (import.meta.env.DEV) {
			// Automated-test hook: seed the browser-storage vault from the console
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			(window as any).__notesSeed = (files: Record<string, string>) => seedDemoVault(files);
		}
	});
</script>

{@render children()}
