/**
 * BadgeModule — красная цифра на иконке приложения (Badging API).
 *
 * Что умеет разное железо:
 *   • Android/Chrome, Windows/macOS Chrome — рисуют число сразу, разрешение на
 *     уведомления не нужно;
 *   • iOS/iPadOS 16.4+, Safari 17 macOS — только для приложения с домашнего экрана и
 *     только при выданном разрешении на уведомления; `setAppBadge(0)` снимает бейдж;
 *   • Firefox/Safari desktop — API нет, функции молча возвращают false.
 *
 * Модуль — тонкая обёртка: любое исключение глотается, потому что бейдж никогда не
 * должен ломать экран. Кто именно ставит число, решает состояние (NotifyState).
 */

/**
 * Есть ли Badging API в этом браузере.
 * @returns {boolean}
 */
export function badgesSupported() {
	return typeof navigator !== 'undefined' && typeof navigator.setAppBadge === 'function';
}

/**
 * Поставить на иконку приложения число непрочитанных.
 * @param {number} count сколько показать; 0 и меньше — снять бейдж
 * @returns {boolean} удалось ли поговорить с API
 */
export function setBadge(count) {
	if (!badgesSupported()) return false;
	const n = Math.max(0, Math.floor(Number(count) || 0));

	try {
		if (n > 0) {
			navigator.setAppBadge(n);
		} else if (typeof navigator.clearAppBadge === 'function') {
			navigator.clearAppBadge();
		} else {
			/* iOS: clearAppBadge может отсутствовать, ноль снимает бейдж и через setAppBadge */
			navigator.setAppBadge(0);
		}
		return true;
	} catch {
		return false;
	}
}

/**
 * Снять бейдж совсем.
 * @returns {boolean} удалось ли поговорить с API
 */
export function clearBadge() {
	return setBadge(0);
}
