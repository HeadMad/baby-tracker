/**
 * UpdateState — «вышла новая версия, обновитесь сами».
 *
 * Зачем: приложение — статическая сборка на GitHub Pages, и новая версия появляется
 * просто как новые файлы на хостинге. Раньше service worker делал skipWaiting() при
 * установке: новая версия подхватывалась молча, а открытая страница продолжала работать
 * на старом коде и могла запросить чанк, которого в новой сборке уже нет — экран ломался.
 *
 * Теперь воркер ждёт (в sw.js нет skipWaiting при install). Задача этого модуля —
 * заметить ожидающего воркера и сказать интерфейсу: «есть обновление». Дальше решает
 * пользователь: карточка вверху настроек и красная точка на иконке настроек в нижней
 * панели. По нажатию «Обновить» — skip-waiting воркеру, controllerchange, reload.
 *
 * Обновление ищется: при старте, при возврате на экран (visibilitychange) и раз в
 * полчаса, пока приложение открыто. В dev-режиме service worker не регистрируется
 * вообще, поэтому ready никогда не станет true.
 *
 * Как sw.js узнаёт, что сборка другая: в собранный sw.js подставляется BUILD_ID
 * (плагин в vite.config.js), и он же входит в имя кэша. Файл байт-в-байт меняется
 * на каждой сборке — событие updatefound срабатывает.
 */

import { base } from '$app/paths';

const SW_PATH = `${base}/sw.js`;
const SW_SCOPE = `${base}/`;
/* Как часто проверять обновление, пока приложение открыто */
const CHECK_EVERY = 30 * 60 * 1000;
/* Сколько ждать controllerchange, прежде чем просто перезагрузить страницу */
const RELOAD_GUARD = 3500;

export default function createUpdateState() {
	/** Новая версия скачана и ждёт активации — пора показать карточку */
	let ready = $state(false);
	/** Идёт применение: кнопка гаснет, второй тап ничего не делает */
	let busy = $state(false);
	/** Регистрация воркера; null — воркера нет (dev, старый браузер, ошибка) */
	let registration = null;
	let started = false;
	let reloading = false;

	function watch(reg) {
		/* Воркер уже ждал до нас: например, страница открыта заново поверх обновления */
		if (reg.waiting && navigator.serviceWorker.controller) ready = true;

		reg.addEventListener('updatefound', () => {
			const worker = reg.installing;
			if (!worker) return;
			worker.addEventListener('statechange', () => {
				/* installed + есть controller = это обновление, а не первая установка */
				if (worker.state === 'installed' && navigator.serviceWorker.controller) ready = true;
			});
		});
	}

	/** Проверить, не появилась ли новая сборка на хостинге. Безопасно вызывать часто */
	async function check() {
		if (!started) return;
		try {
			await registration?.update();
		} catch {
			/* офлайн — проверим в следующий раз */
		}
		if (registration?.waiting && navigator.serviceWorker.controller) ready = true;
	}

	/** Регистрация воркера и подписка на его события. Вызывается один раз из +layout */
	async function init() {
		if (started || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
		if (!import.meta.env.PROD) return;

		started = true;
		try {
			registration = await navigator.serviceWorker.register(SW_PATH, { scope: SW_SCOPE });
		} catch {
			started = false;
			return;
		}

		watch(registration);
		await check();

		document.addEventListener('visibilitychange', () => {
			if (!document.hidden) check();
		});
		setInterval(check, CHECK_EVERY);
	}

	/** Применить обновление: отпустить ожидающего воркера и перезагрузиться */
	async function apply() {
		if (busy) return;
		busy = true;

		const reload = () => {
			if (reloading) return;
			reloading = true;
			location.reload();
		};

		navigator.serviceWorker?.addEventListener('controllerchange', reload, { once: true });

		const waiting = registration?.waiting;
		if (!waiting) {
			/* Ждущего нет (уже активировался) — просто перезагружаемся */
			reload();
			return;
		}

		waiting.postMessage('skip-waiting');
		/* Страховка: если controllerchange не придёт, страница всё равно перезагрузится */
		setTimeout(reload, RELOAD_GUARD);
	}

	return {
		get ready() {
			return ready;
		},
		get busy() {
			return busy;
		},
		init,
		check,
		apply
	};
}
