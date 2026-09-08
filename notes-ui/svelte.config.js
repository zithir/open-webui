import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		adapter: adapter({
			pages: 'build',
			assets: 'build',
			fallback: 'index.html'
		}),
		// `$lib` (and every internal `$lib/...` import of shared modules) points
		// at the original Open WebUI frontend library. notes-ui's own library is
		// `$ui`. `$owui` is the explicit escape hatch for importing shared code.
		files: {
			lib: '../src/lib'
		},
		alias: {
			$ui: 'src/lib',
			'$ui/*': 'src/lib/*',
			$owui: '../src/lib',
			'$owui/*': '../src/lib/*'
		}
	}
};

export default config;
