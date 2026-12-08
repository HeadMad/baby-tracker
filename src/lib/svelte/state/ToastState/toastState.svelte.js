/**
 * ToastState — очередь коротких всплывающих подтверждений.
 * Одна точка показа уведомлений: любые действия приложения говорят через неё.
 */

import { uid } from '$lib/js/Id/index.js';

export default function createToastState() {
	const items = $state([]);

	function dismiss(id) {
		const i = items.findIndex((t) => t.id === id);
		if (i !== -1) items.splice(i, 1);
	}

	/**
	 * @param {string} message текст
	 * @param {'info'|'ok'|'warn'} tone тон
	 */
	function push(message, tone = 'info') {
		const id = uid();
		items.push({ id, message, tone });
		setTimeout(() => dismiss(id), 2600);
		return id;
	}

	return { items, push, dismiss };
}
