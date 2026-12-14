/**
 * StorageModule — слой локального хранения приложения поверх IndexedDB.
 *
 * Чтение синхронное, потому что так работают все потребители: состояние собирается до отрисовки,
 * свёрнутость карточек решается в разметке, тема применяется сразу. Поэтому схема простая:
 *
 * 1. `hydrateStorage()` один раз открывает IndexedDB, переносит унаследованные ключи из
 *    localStorage и поднимает всё в память (`cache`).
 * 2. `readJson` / `readText` читают из памяти — без промисов, без мигания интерфейса.
 * 3. `writeJson` / `writeText` / `removeKey` меняют память и ставят запись в очередь на диск.
 *
 * Очередь на каждый ключ своя: записи уходят строго в том порядке, в каком их сделало приложение,
 * поэтому быстрая серия мутаций не может перезаписать свежие данные старыми.
 *
 * Вне браузера все операции работают как no-op на памяти — модули импортируются где угодно.
 */

import { idbDel, idbGet, idbKeys, idbSet } from '../Idb/index.js';

/** Префикс всех ключей приложения — и в IndexedDB, и в старой localStorage. */
export const KEY_PREFIX = 'baby_tracker_';

/** Метка «перенос из localStorage выполнен». Лежит там же, в IndexedDB. */
const META_KEY = 'baby_tracker_meta_v1';

/** @type {Map<string, any>} */
const cache = new Map();

/** @type {Map<string, Promise<any>>} */
const queues = new Map();

/** @type {Promise<boolean>|null} */
let hydrated = null;

const hasLS = () => {
	try {
		return typeof localStorage !== 'undefined';
	} catch {
		return false;
	}
};

/**
 * Очередь записи: каждая следующая операция по ключу ждёт предыдущую.
 *
 * @param {string} key
 * @param {() => Promise<any>} task
 * @returns {Promise<any>}
 */
function enqueue(key, task) {
	const previous = queues.get(key) || Promise.resolve();
	const next = previous.then(task, task).catch(() => undefined);
	queues.set(key, next);
	return next;
}

/**
 * Разовый перенос локальных данных из localStorage в IndexedDB.
 *
 * Старые версии приложения писали базу, свёрнутость карточек и настройки шума в localStorage.
 * При первом запуске новой версии эти ключи копируются в IndexedDB как есть (значения —
 * те же структуры, схему приводит `migrate` в Db). Флаг в `META_KEY` не даёт перенести дважды
 * и не даёт затереть уже живую базу старым слепком.
 *
 * Записи в localStorage не удаляются: это бесплатная страховка на случай отката версии.
 *
 * @returns {Promise<string[]>} ключи, которые реально переехали
 */
export async function migrateLegacyStorage() {
	if (!hasLS()) return [];
	const meta = await idbGet(META_KEY);
	if (meta && meta.fromLocalStorage) return [];

	/** @type {string[]} */
	const moved = [];
	for (const key of Object.keys(localStorage)) {
		if (!key.startsWith(KEY_PREFIX) || key === META_KEY) continue;
		const raw = localStorage.getItem(key);
		if (raw === null) continue;
		let value;
		try {
			value = JSON.parse(raw);
		} catch {
			value = raw;
		}
		const existing = await idbGet(key);
		if (existing !== undefined) continue;
		if (await idbSet(key, value)) moved.push(key);
	}

	await idbSet(META_KEY, { fromLocalStorage: true, at: new Date().toISOString(), keys: moved });
	return moved;
}

/**
 * Поднять базу в память. Идемпотентно: повторные вызовы возвращают тот же промис.
 *
 * @returns {Promise<boolean>}
 */
export function hydrateStorage() {
	if (hydrated) return hydrated;
	hydrated = (async () => {
		try {
			await migrateLegacyStorage();
			const keys = await idbKeys();
			const values = await Promise.all(keys.map((key) => idbGet(key)));
			keys.forEach((key, i) => {
				if (values[i] !== undefined) cache.set(key, values[i]);
			});
		} catch {
			/* IndexedDB недоступен — остаёмся на памяти, приложение продолжает работать */
		}
		return true;
	})();
	return hydrated;
}

/**
 * Дождаться, пока очередь записи опустеет. Нужно перед закрытием вкладки и в тестах.
 *
 * @returns {Promise<void>}
 */
export async function flushStorage() {
	await Promise.allSettled([...queues.values()]);
}

/**
 * Прочитать JSON по ключу.
 *
 * @param {string} key
 * @returns {any} null при отсутствии
 */
export function readJson(key) {
	const value = cache.get(key);
	return value === undefined ? null : value;
}

/**
 * Записать JSON по ключу. Возврат синхронный: значение уже в памяти, диск догонит.
 *
 * @param {string} key
 * @param {any} value
 * @returns {boolean}
 */
export function writeJson(key, value) {
	cache.set(key, value);
	enqueue(key, () => idbSet(key, value));
	return true;
}

/**
 * Прочитать строку.
 *
 * @param {string} key
 * @returns {string|null}
 */
export function readText(key) {
	const value = cache.get(key);
	return typeof value === 'string' ? value : null;
}

/**
 * Записать строку.
 *
 * @param {string} key
 * @param {string} value
 * @returns {boolean}
 */
export function writeText(key, value) {
	cache.set(key, value);
	enqueue(key, () => idbSet(key, value));
	return true;
}

/**
 * Удалить ключ: сразу из памяти, следом с диска.
 *
 * @param {string} key
 * @returns {void}
 */
export function removeKey(key) {
	cache.delete(key);
	enqueue(key, () => idbDel(key));
}
