/**
 * ClockState — единые тикающие «сейчас» для всех таймеров.
 * Один интервал на приложение вместо интервала в каждом виджете.
 */

export default function createClockState() {
	let now = $state(Date.now());
	let started = false;
	/** @type {ReturnType<typeof setInterval>|null} */
	let timer = null;

	function start() {
		if (started || typeof window === 'undefined') return;
		started = true;
		now = Date.now();
		timer = setInterval(() => {
			now = Date.now();
		}, 1000);
		// при возврате из фона мгновенно синхронизируем время
		document.addEventListener('visibilitychange', () => {
			if (!document.hidden) now = Date.now();
		});
	}

	function stop() {
		if (timer) clearInterval(timer);
		timer = null;
		started = false;
	}

	return {
		start,
		stop,
		get now() {
			return now;
		}
	};
}
