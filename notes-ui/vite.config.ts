import { sveltekit } from '@sveltejs/kit/vite';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';

// Vite executes this config before .env files are loaded, so read them explicitly.
// Shell env var wins over the file, so `WEBUI_BACKEND_URL=... npm run dev` still overrides.
const fileEnv = loadEnv('development', process.cwd(), '');
const backendTarget =
	process.env.WEBUI_BACKEND_URL || fileEnv.WEBUI_BACKEND_URL || 'http://localhost:8080';

const proxy = {
	'/api': { target: backendTarget, changeOrigin: true, ws: true, secure: false },
	'/ollama': { target: backendTarget, changeOrigin: true, secure: false },
	'/openai': { target: backendTarget, changeOrigin: true, secure: false },
	'/oauth': { target: backendTarget, changeOrigin: true, secure: false },
	'/ws': { target: backendTarget, changeOrigin: true, ws: true, secure: false }
};

export default defineConfig({
	plugins: [sveltekit()],
	// Globals that shared code from ../src/lib expects (mirrors the root vite config)
	define: {
		APP_VERSION: JSON.stringify(process.env.npm_package_version),
		APP_BUILD_HASH: JSON.stringify(process.env.APP_BUILD_HASH || 'dev-build')
	},
	resolve: {
		// Shared modules imported from ../src/lib must use a single copy of
		// svelte/kit — force them onto notes-ui's instances.
		dedupe: ['svelte', '@sveltejs/kit']
	},
	server: {
		proxy,
		fs: {
			allow: [fileURLToPath(new URL('..', import.meta.url))]
		}
	},
	preview: {
		proxy
	},
	build: {
		sourcemap: false
	}
});
