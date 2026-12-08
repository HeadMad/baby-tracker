/**
 * FoldModule — какие карточки модулей свёрнуты.
 *
 * Память стрелки в шапке карточки между перезагрузками. Лежит отдельно от базы,
 * потому что это вид экрана, а не данные ребёнка: свёрнутость не должна ни
 * попадать в отчёт для педиатра, ни переезжать при синхронизации.
 *
 * Ключ — id модуля. Страницы собираются из раскладки, модуль перетаскивают и
 * переименовывают, а id остаётся тем же — поэтому свёрнутость не «теряется»
 * после перестановки карточек.
 */

import { readJson, writeJson } from '../Storage/index.js';

const KEY = 'baby_tracker_folded_v1';

/**
 * Словарь свёрнутых: { [id]: true }.
 *
 * Храним только true, а не пары id → boolean: раскрытые — это отсутствие ключа,
 * поэтому словарь не растёт от каждого нового модуля.
 *
 * @returns {Record<string, boolean>}
 */
export function readFolded() {
	const map = readJson(KEY);
	return map && typeof map === 'object' && !Array.isArray(map) ? map : {};
}

/**
 * Свёрнута ли карточка.
 *
 * @param {string} id id модуля
 * @returns {boolean}
 */
export function isFolded(id) {
	return !!id && readFolded()[id] === true;
}

/**
 * Запомнить свёрнутость карточки. Вне браузера — no-op: пререндер не падает.
 *
 * @param {string} id id модуля
 * @param {boolean} value true — свернуть, false — раскрыть и убрать ключ
 */
export function setFolded(id, value) {
	if (!id) return;
	const map = readFolded();
	if (value) map[id] = true;
	else delete map[id];
	writeJson(KEY, map);
}
