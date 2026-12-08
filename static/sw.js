/**
 * Service Worker приложения «Малыш».
 *
 * Стратегии:
 *  - навигация (HTML): network-first с откатом в кеш — свежая версия, когда сеть есть,
 *    и мгновенный старт офлайн, когда её нет;
 *  - статика сборки (/_app/immutable/*, иконки, шрифты): cache-first — файлы неизменяемые,
 *    версия меняется вместе с хешем в имени;
 *  - прочее: stale-while-revalidate.
 *
 * Кеш версионируется константой CACHE — при выкатке новой сборки старые чистятся в activate().
 */

const CACHE = 'malysh-v1';
const SHELL = ['./', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll(SHELL).catch(() => undefined))
			.then(() => self.skipWaiting())
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			const keys = await caches.keys();
			await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
			await self.clients.claim();
		})()
	);
});

self.addEventListener('message', (event) => {
	if (event.data === 'skip-waiting') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
	const req = event.request;
	if (req.method !== 'GET') return;

	const url = new URL(req.url);
	if (url.origin !== self.location.origin) return;

	// Навигация: сеть → кеш → офлайн-оболочка
	if (req.mode === 'navigate') {
		event.respondWith(
			(async () => {
				try {
					const fresh = await fetch(req);
					const cache = await caches.open(CACHE);
					cache.put(req, fresh.clone());
					return fresh;
				} catch {
					const cached = await caches.match(req);
					if (cached) return cached;
					return (await caches.match('./')) || Response.error();
				}
			})()
		);
		return;
	}

	// Неизменяемые ассеты: сначала кеш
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

	// Всё остальное: отдать из кеша, обновить в фоне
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
