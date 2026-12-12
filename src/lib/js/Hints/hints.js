/**
 * HintsModule — показывали ли мы сноску с подсказками в карточке модуля.
 *
 * Подсказки живут в модалке «?» в шапке блока. Сноска внизу блока — только для первого
 * знакомства: как только её закрыли или открыли модалку, сноска больше не появляется.
 * Память лежит отдельно от базы (как и свёрнутость в js/Fold): это состояние экрана,
 * а не данные ребёнка — ему нечего делать ни в отчёте для педиатра, ни в синхронизации.
 *
 * Ключ — id модуля: переименование и перестановка карточек его не сбрасывают.
 */

import { readJson, writeJson } from '../Storage/index.js';

const KEY = 'baby_tracker_hints_seen_v1';

/**
 * Словарь просмотренных: { [id]: true }.
 *
 * Храним только true — непросмотренные это отсутствие ключа, поэтому словарь не растёт
 * от каждого нового модуля.
 *
 * @returns {Record<string, boolean>}
 */
export function readSeenHints() {
	const map = readJson(KEY);
	return map && typeof map === 'object' && !Array.isArray(map) ? map : {};
}

/**
 * Показывали ли подсказки этого модуля.
 *
 * @param {string} id id модуля
 * @returns {boolean}
 */
export function isHintSeen(id) {
	return !!id && readSeenHints()[id] === true;
}

/**
 * Запомнить, что подсказки модуля уже показаны. Вне браузера — no-op: пререндер не
 * должен трогать localStorage.
 *
 * @param {string} id id модуля
 */
export function markHintSeen(id) {
	if (!id) return;
	const map = readSeenHints();
	if (map[id] === true) return;
	map[id] = true;
	writeJson(KEY, map);
}
