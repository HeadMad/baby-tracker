import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Проставляет в собранный sw.js идентификатор сборки вместо __BUILD_ID__.
 *
 * Зачем: service worker обновляется только когда его файл меняется побайтно. Код
 * приложения меняется, а sw.js — нет, поэтому браузер не узнал бы о новой версии
 * вообще. Идентификатор берём из _app/version.json (хеш сборки, который SvelteKit
 * пишет сам) и кладём и в BUILD, и в имя кэша: новая выкладка = новый sw.js =
 * событие updatefound = карточка «Вышла новая версия» в настройках.
 *
 * Плагин последний в списке: adapter-static копирует static/ в build/ в своём
 * closeBundle, значит наш обработчик должен идти после него.
 */
function serviceWorkerVersion() {
	return {
		name: 'sw-version',
		apply: 'build',
		closeBundle() {
			const file = join(process.cwd(), 'build', 'sw.js');
			if (!existsSync(file)) return;

			let id = String(Date.now());
			const meta = join(process.cwd(), 'build', '_app', 'version.json');
			if (existsSync(meta)) {
				try {
					id = JSON.parse(readFileSync(meta, 'utf8')).version || id;
				} catch {
					/* нет метаданных — обойдёмся временной меткой */
				}
			}

			writeFileSync(file, readFileSync(file, 'utf8').replaceAll('__BUILD_ID__', id));
		}
	};
}

export default defineConfig({
	plugins: [sveltekit(), serviceWorkerVersion()],
	// Клиентские переменные PUBLIC_* попадают в сборку через import.meta.env
	envPrefix: ['PUBLIC_', 'VITE_']
});
