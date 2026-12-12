/**
 * NotificationsModule — лента уведомлений для колокольчика в шапке.
 *
 * Собирает два списка из одной базы:
 *   • missed   — запланированные, но вовремя не принятые события (приём лекарств, напоминания);
 *   • upcoming — все предстоящие события.
 *
 * Источники:
 *   • `db.reminders` — обычные напоминания (разовые и ежедневные). Время у повторяющегося
 *     напоминания всегда указывает на ближайшее наступление, поэтому одна запись = одно событие.
 *   • `db.medsChild` / `db.medsParent` — режимы приёма. Факт приёма живёт отдельно, в `db.medLogs`,
 *     поэтому «принято» проверяется по логам: за сегодняшний день для серии, за любой день для
 *     разового приёма.
 *
 * Модуль чистый: никакого DOM, никаких таймеров — всё считается от переданного `now`.
 */

import { dateToStr } from '../Date/date.js';

const DAY = 24 * 60 * 60 * 1000;

/** Разовый приём старше недели в «Пропущенных» не показываем: это уже история, а не напоминание */
export const MISSED_ONCE_DAYS = 7;

const ts = (iso) => {
	const t = new Date(iso).getTime();
	return Number.isNaN(t) ? 0 : t;
};

const normOwner = (owner) => (owner === 'parent' || owner === 'mom' ? 'parent' : 'child');

/** Ближайший приём в то же время суток, что и в режиме */
function slotToday(medTimeIso, now) {
	const src = new Date(medTimeIso);
	const d = new Date(now);
	d.setHours(src.getHours(), src.getMinutes(), 0, 0);
	return d.getTime();
}

/** Приём уже отмечен? `day` = 'YYYY-MM-DD' для серии, null — подойдёт любой день */
function isTaken(logs, medId, owner, day) {
	return logs.some(
		(l) =>
			l.medId === medId &&
			normOwner(l.owner) === owner &&
			(day === null || dateToStr(new Date(l.time)) === day)
	);
}

function ownerName(db, med, owner) {
	if (owner === 'parent') return db.parents?.[0]?.name || 'Родитель';
	const child = (db.children || []).find((c) => c.id === med.childId);
	return child?.name || 'Малыш';
}

function makeItem(kind, source, refId, title, timeMs, now, extra = {}) {
	return {
		id: `${source}:${refId}`,
		refId,
		source,
		kind,
		title,
		time: new Date(timeMs).toISOString(),
		late: kind === 'missed' ? Math.max(0, now - timeMs) : 0,
		...extra
	};
}

function reminderItems(db, now) {
	const out = [];
	for (const r of db.reminders || []) {
		if (r.done) continue;
		const at = ts(r.time);
		if (!at) continue;
		const kind = at > now ? 'upcoming' : 'missed';
		out.push(
			makeItem(kind, 'reminder', r.id, r.title || 'Напоминание', at, now, {
				repeat: r.repeat === 'daily' ? 'daily' : 'once',
				note: r.repeat === 'daily' ? 'ежедневно' : '',
				who: ''
			})
		);
	}
	return out;
}

function medItems(db, now) {
	const out = [];
	const logs = db.medLogs || [];
	const day = dateToStr(new Date(now));

	for (const owner of ['child', 'parent']) {
		const list = (owner === 'parent' ? db.medsParent : db.medsChild) || [];
		for (const med of list) {
			const start = ts(med.time);
			/* Без времени приёма событие не наступает — в ленте ему нечего делать */
			if (!start) continue;

			const extra = {
				owner,
				repeat: med.repeat === 'daily' ? 'daily' : 'once',
				note: med.dose || '',
				who: ownerName(db, med, owner)
			};
			const push = (kind, at) => {
				out.push(makeItem(kind, 'med', med.id, med.name || 'Лекарство', at, now, extra));
			};

			if (med.repeat === 'daily') {
				/* Серия не может начаться раньше своего первого приёма */
				if (start > now) {
					push('upcoming', start);
					continue;
				}
				const slot = slotToday(med.time, now);
				if (slot > now) push('upcoming', slot);
				else if (isTaken(logs, med.id, owner, day)) push('upcoming', slot + DAY);
				else push('missed', slot);
				continue;
			}

			if (start > now) {
				push('upcoming', start);
				continue;
			}
			if (isTaken(logs, med.id, owner, null)) continue;
			if (now - start > MISSED_ONCE_DAYS * DAY) continue;
			push('missed', start);
		}
	}
	return out;
}

/**
 * Лента уведомлений.
 * @param {object} db база трекера
 * @param {number} [now] текущий момент, мс
 * @returns {{missed: object[], upcoming: object[]}} пропущенные (свежие сверху) и предстоящие (ближайшие сверху)
 */
export function buildBellFeed(db, now = Date.now()) {
	const all = [...reminderItems(db, now), ...medItems(db, now)];
	/* Очистка «Пропущенных» ставит метку в настройках: всё, что наступило не позже неё, больше
	   не тянем. Записи о приёме при этом нет — это именно «убрать с глаз», а не «принято» */
	const clearedAt = ts(db?.settings?.missedClearedAt);
	return {
		missed: all
			.filter((i) => i.kind === 'missed' && (!clearedAt || ts(i.time) > clearedAt))
			.sort((a, b) => ts(b.time) - ts(a.time)),
		upcoming: all.filter((i) => i.kind === 'upcoming').sort((a, b) => ts(a.time) - ts(b.time))
	};
}
