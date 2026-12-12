/**
 * ToastState — очередь коротких всплывающих подтверждений.
 * Одна точка показа уведомлений: любые действия приложения говорят через неё.
 *
 * У тоста может быть одно действие — кнопка справа. Два случая:
 *   • «Отмена» после быстрой записи (pushUndo): запись уже в дневнике, но 5 секунд
 *     её можно убрать одним тапом, не заходя в ленту;
 *   • любое другое действие — текст и обработчик задаёт вызывающий.
 * Тост с действием живёт дольше обычного: 2.6 с хватает прочитать, но не дотянуться
 * пальцем до кнопки.
 */

import { uid } from '$lib/js/Id/index.js';

/* Сколько живёт обычное подтверждение */
const SHORT = 2600;
/* Сколько живёт тост с кнопкой «Отмена» — время на реакцию, а не на прочтение */
const LONG = 5200;

export default function createToastState() {
	const items = $state([]);

	function dismiss(id) {
		const i = items.findIndex((t) => t.id === id);
		if (i !== -1) items.splice(i, 1);
	}

	/**
	 * @param {string} message текст
	 * @param {'info'|'ok'|'warn'} tone тон
	 * @param {{ label: string, onclick: () => void, duration?: number }} [action] кнопка в тосте
	 * @returns {string} id тоста
	 */
	function push(message, tone = 'info', action = null) {
		const id = uid();
		items.push({ id, message, tone, action: action || null });
		setTimeout(() => dismiss(id), action?.duration ?? SHORT);
		return id;
	}

	/**
	 * Подтверждение записи с возможностью отменить её, пока тост на экране.
	 *
	 * @param {string} message что записали
	 * @param {() => void} undo как откатить — обычно удаление только что созданной записи
	 * @returns {string} id тоста
	 */
	function pushUndo(message, undo) {
		return push(message, 'ok', {
			label: 'Отмена',
			duration: LONG,
			onclick: () => {
				undo();
				push('Запись отменена', 'info');
			}
		});
	}

	return { items, push, pushUndo, dismiss };
}
