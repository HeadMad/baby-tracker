/**
 * PersistModule — просьба к браузеру не вычищать наше хранилище.
 *
 * Зачем: всё, что пользователь записал, живёт в IndexedDB на устройстве. По умолчанию
 * хранилище «best effort»: когда у браузера кончается место, он имеет право стереть нашу
 * базу целиком, не спрашивая. `navigator.storage.persist()` переводит origin в режим
 * «persistent» — такую базу браузер не чистит сам, только по команде пользователя.
 *
 * Поведение платформ:
 *   • Android/Chrome — вызов проходит молча, решение принимается по «вовлечённости»
 *     (установленное PWA получает сразу);
 *   • iOS/Safari — для приложения с домашнего экрана true приходит сразу, в остальных
 *     случаях запрос разрешения не показывается;
 *   • Firefox — показывает пользователю диалог разрешения.
 *
 * Модуль ничего не решает про данные: он только спрашивает браузер и возвращает ответ.
 * Вызывается один раз при старте (см. +layout.svelte), повторно дёргать безопасно —
 * повторный вызов просто вернёт текущее состояние.
 */

/**
 * Хранилище уже в режиме persistent?
 * @returns {Promise<boolean>} false, если API нет или браузер отказал
 */
export async function storagePersisted() {
	try {
		return !!(await navigator.storage?.persisted?.());
	} catch {
		return false;
	}
}

/**
 * Попросить у браузера защищённое хранилище. Идемпотентно.
 * @returns {Promise<'granted'|'denied'|'unsupported'|'error'>} ответ браузера
 */
export async function ensurePersisted() {
	if (typeof navigator === 'undefined') return 'unsupported';
	if (!navigator.storage?.persist) return 'unsupported';

	try {
		if (await navigator.storage.persisted()) return 'granted';
		return (await navigator.storage.persist()) ? 'granted' : 'denied';
	} catch {
		return 'error';
	}
}

/**
 * Сколько места занято и сколько дают.
 * @returns {Promise<{usage: number, quota: number}>} байты; нули, если браузер не отвечает
 */
export async function storageEstimate() {
	try {
		const e = await navigator.storage?.estimate?.();
		return { usage: e?.usage ?? 0, quota: e?.quota ?? 0 };
	} catch {
		return { usage: 0, quota: 0 };
	}
}
