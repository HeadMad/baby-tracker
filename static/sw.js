/**
 * Service Worker приложения «Малыш».
 *
 * Стратегии:
 *  - навигация (HTML): cache-first с обновлением в фоне. Открываем последнюю
 *    ЗАГРУЖЕННУЮ версию мгновенно — в метро, в лифте, с одним делением сети страница
 *    не ждёт таймаута и не падает; свежий HTML подтягивается следом и станет виден при
 *    следующем запуске. Обновление кода приходит не так, а через новую сборку sw.js
 *    (см. js/UpdateState): воркер ждёт, пользователь жмёт «Обновить» в настройках;
 *  - статика сборки (/_app/immutable/*, иконки, шрифты): cache-first — файлы
 *    неизменяемые, версия меняется вместе с хешем в имени;
 *  - прочее: stale-while-revalidate.
 *
 * __BUILD_ID__ подставляет build-плагин в vite.config.js: он же имя кэша, поэтому
 * каждая выкладка — это новый sw.js и событие updatefound в приложении.
 *
 * Отдельно от кэша приложения живёт кэш NOTIFY_CACHE со снимком ближайших событий:
 * по нему воркер сам показывает уведомления, когда приложения нет на экране
 * (Periodic Background Sync в Chromium/Android), и ставит число на иконку.
 */

const BUILD = '__BUILD_ID__';
const CACHE = `malysh-${BUILD}`;
/** Кэш снимка событий; переживает обновления сборки, иначе фоновая проверка теряет данные */
const NOTIFY_CACHE = 'malysh-notify';

const SHELL = ['./', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];
const SNAPSHOT_PATH = './__notify.json';
/** Сколько ждём сеть на навигации, прежде чем отдать кэш (слабый интернет) */
const NAV_TIMEOUT = 4000;
/** Свежесть для шторки: то, что проспали сутки, уже история, а не напоминание */
const FRESH_WINDOW = 3 * 60 * 60 * 1000;

/* ---------- установка и активация ---------- */

self.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll(SHELL))
			.catch(() => undefined)
		/* skipWaiting здесь НЕТ намеренно: новая версия ждёт, пока пользователь нажмёт
		   «Обновить» в настройках. Иначе открытая страница остаётся на старом коде,
		   а её ленивые чанки уже удалены — экран ломается */
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			const keys = await caches.keys();
			await Promise.all(keys.filter((k) => k !== CACHE && k !== NOTIFY_CACHE).map((k) => caches.delete(k)));
			await self.clients.claim();
		})()
	);
});

self.addEventListener('message', (event) => {
	if (event.data === 'skip-waiting') self.skipWaiting();
	if (event.data && event.data.type === 'notify-sweep') event.waitUntil(sweep());
});

/* ---------- выборка ---------- */

self.addEventListener('fetch', (event) => {
	const req = event.request;
	if (req.method !== 'GET') return;

	const url = new URL(req.url);
	if (url.origin !== self.location.origin) return;

	if (req.mode === 'navigate') {
		event.respondWith(handleNavigate(event, req));
		return;
	}

	/* Неизменяемые ассеты: сначала кэш */
	if (url.pathname.includes('/_app/immutable/')) {
		event.respondWith(
			(async () => {
				const cached = await caches.match(req);
				if (cached) return cached;
				const fresh = await fetch(req);
				const cache = await caches.open(CACHE);
				cache.put(req, fresh.clone());
				return fresh;
			})()
		);
		return;
	}

	/* Всё остальное: отдать из кэша, обновить в фоне */
	event.respondWith(
		(async () => {
			const cache = await caches.open(CACHE);
			const cached = await cache.match(req);
			const network = fetch(req)
				.then((res) => {
					if (res.ok) cache.put(req, res.clone());
					return res;
				})
				.catch(() => cached);
			return cached || network;
		})()
	);
});

/**
 * Навигация: кэш сразу, сеть — вдогонку.
 * Кэша нет (первый запуск) — ждём сеть не дольше NAV_TIMEOUT и откатываемся
 * на оболочку: пустой экран хуже, чем версия недельной давности.
 *
 * @param {FetchEvent} event событие выборки — нужно, чтобы сеть дожила до конца
 * @param {Request} req запрос навигации
 * @returns {Promise<Response>} страница приложения
 */
async function handleNavigate(event, req) {
	const cache = await caches.open(CACHE);
	const cached = await cache.match(req);

	if (cached) {
		event.waitUntil(refreshNavigation(cache, req));
		return cached;
	}

	const fresh = await networkWithTimeout(req, NAV_TIMEOUT);
	if (fresh?.ok) {
		await cache.put(req, fresh.clone());
		return fresh;
	}

	const shell = (await cache.match('./')) || (await cache.match('./404.html'));
	return shell || fresh || Response.error();
}

/** Обновить HTML в кэше в фоне: следующий запуск откроется на свежей версии */
async function refreshNavigation(cache, req) {
	try {
		const fresh = await fetch(req);
		if (fresh.ok) await cache.put(req, fresh.clone());
	} catch {
		/* офлайн — остаёмся на том, что есть */
	}
}

/**
 * fetch с ограничением по времени.
 * @param {Request} req запрос
 * @param {number} ms сколько ждать
 * @returns {Promise<Response|null>} ответ или null, если сети нет / она не успела
 */
function networkWithTimeout(req, ms) {
	return new Promise((resolve) => {
		const timer = setTimeout(() => resolve(null), ms);
		fetch(req).then(
			(res) => {
				clearTimeout(timer);
				resolve(res);
			},
			() => {
				clearTimeout(timer);
				resolve(null);
			}
		);
	});
}

/* ---------- уведомления и бейдж ---------- */

/**
 * Показать то, что уже наступило, по снимку событий из NOTIFY_CACHE.
 * Вызывается: фоновой синхронизацией (Android), сообщением из приложения, пушем.
 * @returns {Promise<void>}
 */
async function sweep() {
	const state = await readSnapshot();
	if (!state || !Array.isArray(state.items)) return;

	const now = Date.now();
	const told = new Set(state.told || []);
	const due = state.items
		.filter((i) => i && typeof i.at === 'number' && i.at <= now && now - i.at < FRESH_WINDOW && !told.has(i.id))
		.sort((a, b) => a.at - b.at);
	if (!due.length) return;

	/* Больше трёх сразу — это не напоминание, а завал в шторке */
	for (const item of due.slice(-3)) {
		const shown = await showNotification(item.title || 'Малыш', {
			body: item.body || '',
			tag: item.id
		});
		if (shown) told.add(item.id);
	}

	state.told = [...told].slice(-200);
	await writeSnapshot(state);

	const dueTotal = state.items.filter((i) => i && typeof i.at === 'number' && i.at <= now).length;
	await setBadge(dueTotal);
}

/** @param {string} title заголовок @param {NotificationOptions} options тело и тег */
async function showNotification(title, options) {
	try {
		await self.registration.showNotification(title, {
			icon: new URL('./icons/icon-192.png', self.registration.scope).href,
			badge: new URL('./icons/icon-192.png', self.registration.scope).href,
			data: { url: self.registration.scope },
			...options
		});
		return true;
	} catch {
		return false;
	}
}

/** @param {number} count число на иконке приложения */
async function setBadge(count) {
	try {
		if (typeof self.navigator?.setAppBadge !== 'function') return;
		if (count > 0) self.navigator.setAppBadge(count);
		else self.navigator.clearAppBadge?.();
	} catch {
		/* бейдж — украшение: его отсутствие не должно ломать проверку */
	}
}

/** @returns {Promise<object|null>} снимок событий или null */
async function readSnapshot() {
	try {
		const cache = await caches.open(NOTIFY_CACHE);
		const res = await cache.match(SNAPSHOT_PATH);
		return res ? await res.json() : null;
	} catch {
		return null;
	}
}

/** @param {object} state снимок событий */
async function writeSnapshot(state) {
	try {
		const cache = await caches.open(NOTIFY_CACHE);
		await cache.put(SNAPSHOT_PATH, new Response(JSON.stringify(state), { headers: { 'content-type': 'application/json' } }));
	} catch {
		/* ignore */
	}
}

/* Фоновая проверка: Chromium/Android будит воркер сам, примерно раз в 15 минут */
self.addEventListener('periodicsync', (event) => {
	if (event.tag === 'malysh-notify') event.waitUntil(sweep());
});

/* Разовая синхронизация: приходит, когда сеть появилась */
self.addEventListener('sync', (event) => {
	if (event.tag === 'notify-sweep') event.waitUntil(sweep());
});

/* ---------- push (включается, когда появится сервер рассылки) ---------- */

self.addEventListener('push', (event) => {
	let payload = {};
	try {
		payload = event.data ? event.data.json() : {};
	} catch {
		payload = { body: event.data?.text?.() || '' };
	}

	event.waitUntil(
		(async () => {
			await showNotification(payload.title || 'Малыш', {
				body: payload.body || '',
				tag: payload.tag
			});
			if (typeof payload.count === 'number') await setBadge(payload.count);
		})()
	);
});

self.addEventListener('notificationclick', (event) => {
	event.notification.close();
	const target = event.notification.data?.url || self.registration.scope;

	event.waitUntil(
		(async () => {
			const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
			for (const client of clients) {
				if (client.url.startsWith(self.registration.scope)) {
					await client.focus();
					return;
				}
			}
			await self.clients.openWindow(target);
		})()
	);
});
