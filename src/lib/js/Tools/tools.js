/**
 * ToolsModule — инструменты шапки: то, что стоит справа возле колокольчика.
 *
 * Инструмент — не карточка и не модуль: у него нет событий и настроек модуля.
 * Он либо есть в шапке, либо нет, и стоит слева направо в том порядке, какой
 * задан в настройках (`toolsOrder` в `settings`). Порядок общий для всех
 * страниц: шапка одна.
 *
 * Шум — это тот же Web Audio, что жил в карточке родителей: состояние вынесено
 * в `NoiseState`, поэтому звук не привязан ни к странице, ни к попапу.
 */

export const TOOLS = {
	noise: {
		key: 'noise',
		label: 'Белый шум',
		icon: 'noise',
		hint: 'Звук для успокоения: вид, громкость, запуск'
	},
	bell: {
		key: 'bell',
		label: 'Уведомления',
		icon: 'bell',
		hint: 'Пропущенные и предстоящие события'
	}
};

/** Порядок по умолчанию: шум, потом колокольчик */
export const TOOL_ORDER = ['noise', 'bell'];

/**
 * Любой список ключей (из localStorage, бэкапа или drag-n-drop) приводит к
 * валидному порядку: только известные инструменты, без дублей, в конце —
 * недостающие. Колокольчик не выключается, поэтому он есть всегда.
 */
export function normalizeToolsOrder(list) {
	const known = new Set(Object.keys(TOOLS));
	const out = [];
	for (const key of Array.isArray(list) ? list : []) {
		if (typeof key !== 'string' || !known.has(key) || out.includes(key)) continue;
		out.push(key);
	}
	for (const key of TOOL_ORDER) if (!out.includes(key)) out.push(key);
	return out;
}

/** Метаданные инструмента по ключу; null — ключ неизвестен */
export function toolOf(key) {
	return TOOLS[key] || null;
}
