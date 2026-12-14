/**
 * PushModule — системные уведомления и подписка на push.
 *
 * Что здесь есть и чего нет (важно понимать до чтения кода):
 *
 *   • Web Push «из интернета, при закрытом приложении» требует СЕРВЕРА: он хранит
 *     подписки и подписывает запросы VAPID-ключом. У нас статический хостинг, поэтому
 *     клиентская часть готова (subscription + обработчик push в sw.js), но включается
 *     только когда в VAPID_PUBLIC_KEY появится ключ, а в PUSH_ENDPOINT — адрес, куда
 *     отправлять подписку. До тех пор subscribe() возвращает null и ничего не делает.
 *
 *   • Без сервера уже работает: разрешение на уведомления, показ системного уведомления
 *     через service worker (уведомление висит в шторке, даже если приложение свёрнуто),
 *     бейдж на иконке (js/Badge) и периодическая фоновая проверка — Periodic Background
 *     Sync в Chromium/Android: раз в ~15 минут sw.js просыпается сам, смотрит снимок
 *     ближайших событий и показывает то, что уже наступило. iOS фоновую синхронизацию
 *     не умеет — там до появления сервера живём на бейдже и уведомлениях, пока
 *     приложение на экране.
 *
 * Снимок событий (`writeNotifySnapshot`) — единственный мост между приложением и sw.js:
 * обычный JSON в Cache API по фиксированному URL, потому что Cache API доступен и окну,
 * и воркеру, и не требует второй схемы IndexedDB.
 */

import { base } from '$app/paths';

/** Публичный VAPID-ключ сервера рассылки; пусто — push выключен (см. шапку) */
export const VAPID_PUBLIC_KEY = '';

/** Адрес, куда POST-ом уходит подписка; пусто — push выключен */
export const PUSH_ENDPOINT = '';

/** Тег фоновой проверки: тем же именем sw.js ищет свой обработчик periodicsync */
export const PERIODIC_TAG = 'malysh-notify';

const SW_PATH = `${base}/sw.js`;
const SW_SCOPE = `${base}/`;
const SNAPSHOT_PATH = `${base}/__notify.json`;
const ICON_PATH = `${base}/icons/icon-192.png`;

/** Кэш снимка событий: sw.js не удаляет его при обновлении сборки */
export const NOTIFY_CACHE = 'malysh-notify';

/* ---------- разрешения и поддержка ---------- */

/**
 * Умеет ли браузер показывать уведомления вообще.
 * @returns {boolean}
 */
export function notificationsSupported() {
	return typeof window !== 'undefined' && typeof Notification !== 'undefined';
}

/**
 * Текущее разрешение на уведомления.
 * @returns {'granted'|'denied'|'default'|'unsupported'}
 */
export function notificationPermission() {
	if (!notificationsSupported()) return 'unsupported';
	return Notification.permission;
}

/**
 * Спросить разрешение. На iOS обязателен клик пользователя — вызывать только из обработчика.
 * @returns {Promise<'granted'|'denied'|'default'|'unsupported'>}
 */
export async function requestNotificationPermission() {
	if (!notificationsSupported()) return 'unsupported';
	try {
		return await Notification.requestPermission();
	} catch {
		return 'denied';
	}
}

/**
 * Есть ли Push API (нужен для рассылки с сервера).
 * @returns {boolean}
 */
export function pushSupported() {
	return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window;
}

/* ---------- service worker ---------- */

/**
 * Регистрация service worker: сначала ищем существующую, потом регистрируем.
 * @returns {Promise<ServiceWorkerRegistration|null>}
 */
export async function serviceWorkerRegistration() {
	if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
	try {
		return (await navigator.serviceWorker.getRegistration(SW_SCOPE)) ?? (await navigator.serviceWorker.register(SW_PATH, { scope: SW_SCOPE }));
	} catch {
		return null;
	}
}

/* ---------- push-подписка ---------- */

/**
 * base64url → Uint8Array: applicationServerKey принимает только байты.
 * @param {string} value строка ключа
 * @returns {Uint8Array} байты ключа
 */
function keyToBytes(value) {
	const padded = (value + '='.repeat((4 - (value.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
	const raw = atob(padded);
	const out = new Uint8Array(raw.length);
	for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
	return out;
}

/**
 * Текущая push-подписка устройства.
 * @returns {Promise<PushSubscription|null>}
 */
export async function currentSubscription() {
	const reg = await serviceWorkerRegistration();
	try {
		return (await reg?.pushManager?.getSubscription()) ?? null;
	} catch {
		return null;
	}
}

/**
 * Подписаться на рассылку. Без VAPID-ключа это no-op: сервера ещё нет.
 * @param {string} [vapidKey] публичный ключ; по умолчанию VAPID_PUBLIC_KEY
 * @returns {Promise<PushSubscription|null>} подписка или null, если push не настроен
 */
export async function subscribe(vapidKey = VAPID_PUBLIC_KEY) {
	if (!vapidKey || !pushSupported()) return null;
	if (notificationPermission() !== 'granted') return null;

	const reg = await serviceWorkerRegistration();
	if (!reg?.pushManager) return null;

	try {
		const sub =
			(await reg.pushManager.getSubscription()) ??
			(await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(vapidKey) }));

		/* Подписку надо положить на сервер, иначе слать некому. Нет адреса — нет рассылки */
		if (PUSH_ENDPOINT) {
			await fetch(PUSH_ENDPOINT, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(sub)
			}).catch(() => undefined);
		}
		return sub;
	} catch {
		return null;
	}
}

/**
 * Отписаться от рассылки.
 * @returns {Promise<boolean>} была ли подписка и удалилась ли она
 */
export async function unsubscribe() {
	const sub = await currentSubscription();
	if (!sub) return false;
	try {
		return await sub.unsubscribe();
	} catch {
		return false;
	}
}

/* ---------- показ уведомления ---------- */

/**
 * Показать системное уведомление через service worker (живёт в шторке, кликабельно).
 * @param {string} title заголовок: имя напоминания или приёма
 * @param {object} [options] { body, tag, url, count }
 * @returns {Promise<boolean>} удалось ли показать
 */
export async function show(title, options = {}) {
	if (notificationPermission() !== 'granted') return false;

	const reg = await serviceWorkerRegistration();
	const payload = {
		body: options.body ?? '',
		tag: options.tag ?? undefined,
		icon: ICON_PATH,
		badge: ICON_PATH,
		data: { url: options.url ?? SW_SCOPE }
	};

	try {
		if (reg) {
			await reg.showNotification(title, payload);
			return true;
		}
		/* без воркера — обычное уведомление окна: клик не открывает приложение, но видно */
		new Notification(title, payload);
		return true;
	} catch {
		return false;
	}
}

/* ---------- снимок событий для фоновой проверки ---------- */

/**
 * Записать снимок ближайших событий, чтобы sw.js мог проверить их без приложения.
 * @param {{missed: number, items: Array<{id: string, title: string, body: string, at: number}>}} snapshot
 * @returns {Promise<boolean>} удалось ли записать
 */
export async function writeNotifySnapshot(snapshot) {
	if (typeof caches === 'undefined') return false;
	try {
		const cache = await caches.open(NOTIFY_CACHE);
		const body = JSON.stringify({ ...snapshot, savedAt: Date.now() });
		await cache.put(SNAPSHOT_PATH, new Response(body, { headers: { 'content-type': 'application/json' } }));
		return true;
	} catch {
		return false;
	}
}

/**
 * Читать снимок обратно (нужно только для отладки и тестов).
 * @returns {Promise<object|null>}
 */
export async function readNotifySnapshot() {
	if (typeof caches === 'undefined') return null;
	try {
		const cache = await caches.open(NOTIFY_CACHE);
		const res = await cache.match(SNAPSHOT_PATH);
		return res ? await res.json() : null;
	} catch {
		return null;
	}
}

/* ---------- фоновая проверка ---------- */

/**
 * Включить периодическую фоновую проверку (Chromium/Android, установленное PWA).
 * @param {string} [tag] тег синхронизации, по умолчанию PERIODIC_TAG
 * @returns {Promise<boolean>} зарегистрировалась ли проверка
 */
export async function enablePeriodicSync(tag = PERIODIC_TAG) {
	const reg = await serviceWorkerRegistration();
	if (!reg?.periodicSync) return false;

	try {
		const status = await navigator.permissions?.query({ name: 'periodic-background-sync' });
		if (status && status.state !== 'granted') return false;
		await reg.periodicSync.register(tag, { minInterval: 15 * 60 * 1000 });
		return true;
	} catch {
		return false;
	}
}

/**
 * Попросить воркер проверить снимок прямо сейчас (например, когда приложение уходит в фон).
 * @returns {Promise<boolean>} ушло ли сообщение
 */
export async function requestSweep() {
	const reg = await serviceWorkerRegistration();
	const worker = reg?.active;
	if (!worker) return false;
	try {
		worker.postMessage({ type: 'notify-sweep' });
		return true;
	} catch {
		return false;
	}
}
