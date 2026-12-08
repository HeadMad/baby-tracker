import adapter from '@sveltejs/adapter-static';

/**
 * Сборка — полностью статическая (GitHub Pages).
 * BASE_PATH задаётся в CI: '/baby-tracker' для github.io/<repo>/,
 * '' (пустая строка) — когда прикручен кастомный домен (baby-tracker.headmad.ru).
 */
const base = process.env.BASE_PATH ?? '';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	kit: {
		adapter: adapter({ fallback: '404.html' }),
		paths: { base, relative: false },
		alias: {
			$lib: './src/lib'
		}
	}
};

export default config;
