/**
 * NotifyState — одно место, где решается, что показать вне экрана приложения:
 * число на иконке, системное уведомление, снимок событий для фоновой проверки.
 *
 * Вход один: `sync(feed)` — тот же `buildBellFeed(db, now)`, что рисует колокольчик.
 * Значит, бейдж и уведомления не могут разойтись с лентой в приложении: и там, и там
 * один и тот же список пропущенных.
 *
 * Что делает sync:
 *   1. считает бейдж (js/Badge) — только когда число изменилось, чтобы не дёргать API
 *      каждую секунду;
 *   2. раз в минуту кладёт снимок ближайших событий (js/Push) — по нему sw.js может
 *      разбудить себя сам и показать то, что наступило без приложения (Android);
 *   3. если разрешение выдано и приложение свёрнуто — показывает системное уведомление
 *      о новом пропущенном. В самом приложении колокольчик уже мигает, дублировать
 *      шторкой на глазах у пользователя незачем.
 *
 * Разрешение спрашиваем только из клика (кнопка «Включить уведомления» в настройках):
 * на iOS браузер молча откажет в разрешении, запрошенном не из жеста.
 */

import { setBadge, clearBadge } from '$lib/js/Badge/index.js';
import * as push from '$lib/js/Push/index.js';
import { fmtT } from '$lib/js/Date/index.js';

/* Снимок переписываем не чаще раза в минуту: он нужен фоновой проверке, а не экрану */
const SNAPSHOT_EVERY = 60 * 1000;
/* Сколько часов вперёд кладём в снимок: сутки-двое — с запасом на «приложение закрыто» */
const SNAPSHOT_HORIZON = 48 * 60 * 60 * 1000;

export default function createNotifyState() {
	/** 'granted' | 'denied' | 'default' | 'unsupported' */
	let permission = $state('unsupported');
	/** Сколько пропущенного «висит» на бейдже — то же число, что в колокольчике */
	let missed = $state(0);
	/** Идёт запрос разрешения: кнопка в настройках гаснет */
	let pending = $state(false);

	/* О чём уже сказали системным уведомлением: id из ленты */
	const told = new Set();
	let lastSnapshotAt = 0;

	/** Прочитать текущее разрешение и, если оно есть, включить фоновую проверку */
	function init() {
		permission = push.notificationPermission();
		if (permission === 'granted') {
			push.enablePeriodicSync();
			setBadge(missed);
		}
	}

	/** Спросить разрешение у системы. Вызывать только из обработчика клика */
	async function enable() {
		if (pending) return;
		pending = true;
		try {
			permission = await push.requestNotificationPermission();
			if (permission !== 'granted') return;

			/* Сейчас это no-op: VAPID-ключа ещё нет. Появится сервер — подписка уйдёт сама */
			await push.subscribe();
			await push.enablePeriodicSync();
			setBadge(missed);
		} finally {
			pending = false;
		}
	}

	/**
	 * Синхронизировать внешний вид приложения со свежей лентой.
	 * @param {{missed: object[], upcoming: object[]}} feed результат buildBellFeed
	 */
	function sync(feed) {
		const list = Array.isArray(feed?.missed) ? feed.missed : [];
		const upcoming = Array.isArray(feed?.upcoming) ? feed.upcoming : [];

		if (list.length !== missed) {
			missed = list.length;
			if (missed > 0) setBadge(missed);
			else clearBadge();
		}

		const now = Date.now();
		if (now - lastSnapshotAt > SNAPSHOT_EVERY) {
			lastSnapshotAt = now;
			push.writeNotifySnapshot({
				missed: list.length,
				items: [...list, ...upcoming]
					.filter((i) => {
						const at = new Date(i.time).getTime();
						return !Number.isNaN(at) && at <= now + SNAPSHOT_HORIZON;
					})
					.map((i) => ({
						id: i.id,
						title: i.title,
						body: body(i),
						at: new Date(i.time).getTime()
					}))
			});
		}

		if (permission !== 'granted') return;

		/* Новые пропущенные: сообщаем шторкой только когда приложение не на экране */
		const fresh = list.filter((i) => !told.has(i.id));
		if (!fresh.length) return;
		for (const item of fresh) told.add(item.id);

		if (typeof document === 'undefined' || !document.hidden) return;
		for (const item of fresh.slice(-3)) {
			push.show(item.title, { body: body(item), tag: item.id });
		}
	}

	/** Подпись под заголовком уведомления: время и уточнение из модуля */
	function body(item) {
		const when = fmtT(item.time);
		const extra = item.note || item.who || '';
		const kind = item.kind === 'missed' ? 'Пропущено' : 'Скоро';
		return extra ? `${kind} в ${when} · ${extra}` : `${kind} в ${when}`;
	}

	return {
		get permission() {
			return permission;
		},
		get missed() {
			return missed;
		},
		get pending() {
			return pending;
		},
		/** Разрешение выдано: система показывает уведомления и (на iOS) бейдж */
		get enabled() {
			return permission === 'granted';
		},
		/** Можно ли ещё спросить разрешение: отказ браузер запомнил навсегда */
		get requestable() {
			return permission === 'default';
		},
		init,
		enable,
		sync
	};
}
