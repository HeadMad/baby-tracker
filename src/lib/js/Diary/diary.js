/**
 * DiaryModule — сборка ленты событий за день.
 * Чистая функция: (db, 'YYYY-MM-DD') → отсортированный массив элементов ленты.
 * Здесь же реализована связка «симптом ← еда и лекарства мамы за 2–12 ч до него».
 */

import { parseDate, fmtT } from '../Date/index.js';
import { fmtDur } from '../Format/index.js';
import { DIAPER, CONSISTENCY, MEAL, REACTION, symptomMeta } from '../Db/index.js';

const LINK_FROM_MS = 2 * 3600 * 1000;
const LINK_TO_MS = 12 * 3600 * 1000;

/* Коллекции, привязанные к ребёнку: в ленте показываем только его записи */
const SCOPED = ['sleep', 'feedings', 'diapers', 'baths', 'symptoms', 'medsChild', 'medsParent', 'meals', 'notes', 'generic'];

/** Сузить базу до записей одного ребёнка. Записи без childId считаем общими. */
function scoped(db, childId) {
	if (!childId) return db;
	const out = { ...db };
	for (const k of SCOPED) {
		if (Array.isArray(db[k])) out[k] = db[k].filter((e) => !e.childId || e.childId === childId);
	}
	return out;
}

const inDay = (iso, from, to) => {
	const t = new Date(iso).getTime();
	return t >= from.getTime() && t <= to.getTime();
};

/**
 * @param {object} db
 * @param {string} day 'YYYY-MM-DD'
 * @returns {Array<{id:string,time:string,sort:number,icon:string,title:string,detail:string,tone:string,links?:string[]}>}
 */
export function collectDayEvents(db, day, childId = db.activeChildId) {
	db = scoped(db, childId);
	const d0 = parseDate(day);
	const d1 = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate(), 23, 59, 59, 999);
	const out = [];

	for (const s of db.sleep || []) {
		if (!inDay(s.start, d0, d1)) continue;
		out.push({
			id: s.id,
			collection: 'sleep',
			time: fmtT(s.start),
			sort: new Date(s.start).getTime(),
			icon: 'moon',
			title: 'Сон',
			detail: s.end ? `${fmtT(s.start)} – ${fmtT(s.end)} · ${fmtDur(new Date(s.end) - new Date(s.start))}` : `начат в ${fmtT(s.start)} · идёт`,
			tone: 'lav'
		});
	}

	for (const f of db.feedings || []) {
		if (!inDay(f.start, d0, d1)) continue;
		const isBottle = f.mode === 'bottle';
		out.push({
			id: f.id,
			collection: 'feedings',
			time: fmtT(f.start),
			sort: new Date(f.start).getTime(),
			icon: isBottle ? 'bottle' : 'breast',
			title: isBottle ? `Бутылочка ${f.volume || 0} мл` : `Грудь ${f.side === 'left' ? 'левая' : 'правая'}`,
			detail: isBottle
				? f.content === 'formula'
					? 'смесь'
					: 'грудное молоко'
				: f.end
					? fmtDur(new Date(f.end) - new Date(f.start))
					: 'кормление идёт',
			tone: 'accent'
		});
	}

	for (const x of db.diapers || []) {
		if (!inDay(x.time, d0, d1)) continue;
		out.push({
			id: x.id,
			collection: 'diapers',
			time: fmtT(x.time),
			sort: new Date(x.time).getTime(),
			icon: 'diaper',
			title: `Подгузник · ${DIAPER[x.type]?.label || x.type}`,
			detail: x.consistency ? `стул: ${CONSISTENCY[x.consistency]?.label}` : '',
			tone: DIAPER[x.type]?.color || 'info'
		});
	}

	for (const m of db.meals || []) {
		if (!inDay(m.time, d0, d1)) continue;
		out.push({
			id: m.id,
			collection: 'meals',
			time: fmtT(m.time),
			sort: new Date(m.time).getTime(),
			icon: 'food',
			title: `Мама · ${MEAL[m.mealType]?.label || 'приём пищи'}`,
			detail: [
				m.products,
				m.isNew ? 'новый продукт' : '',
				m.reaction ? `реакция: ${REACTION[m.reaction]?.label || m.reactionLabel || ''}` : ''
			]
				.filter(Boolean)
				.join(' · '),
			tone: 'info'
		});
	}

	for (const l of db.medLogs || []) {
		if (!inDay(l.time, d0, d1)) continue;
		const source = l.owner === 'mom' ? db.medsMom : db.medsChild;
		const med = (source || []).find((m) => m.id === l.medId);
		out.push({
			id: l.id,
			collection: 'medLogs',
			time: fmtT(l.time),
			sort: new Date(l.time).getTime(),
			icon: 'pill',
			title: `${l.owner === 'mom' ? 'Мама' : 'Малыш'} · ${med?.name || 'препарат'}`,
			detail: med?.dose || 'приём препарата',
			tone: 'mint'
		});
	}

	for (const s of db.symptoms || []) {
		if (!inDay(s.time, d0, d1)) continue;
		const t = new Date(s.time).getTime();
		const linked = [];
		for (const m of db.meals || []) {
			const dt = t - new Date(m.time).getTime();
			if (dt >= LINK_FROM_MS && dt <= LINK_TO_MS) {
				linked.push(`еда: ${m.products || MEAL[m.mealType]?.label} (${fmtT(m.time)})`);
			}
		}
		for (const l of db.medLogs || []) {
			const dt = t - new Date(l.time).getTime();
			if (dt >= LINK_FROM_MS && dt <= LINK_TO_MS) {
				const source = l.owner === 'mom' ? db.medsMom : db.medsChild;
				const med = (source || []).find((m) => m.id === l.medId);
				linked.push(`${l.owner === 'mom' ? 'мама' : 'малыш'}: ${med?.name || 'препарат'} (${fmtT(l.time)})`);
			}
		}
		out.push({
			id: s.id,
			collection: 'symptoms',
			time: fmtT(s.time),
			sort: t,
			icon: 'warn',
			title: symptomMeta(s).label,
			detail: linked.length ? linked.join('; ') : 'за 2–12 ч до симптома еды и лекарств не отмечено',
			tone: symptomMeta(s).color,
			links: linked
		});
	}

	for (const b of db.baths || []) {
		if (!inDay(b.start, d0, d1)) continue;
		out.push({
			id: b.id,
			collection: 'baths',
			time: fmtT(b.start),
			sort: new Date(b.start).getTime(),
			icon: 'bath',
			title: 'Купание',
			detail: b.end ? fmtDur(new Date(b.end) - new Date(b.start)) : 'купание идёт',
			tone: 'info'
		});
	}

	for (const n of db.notes || []) {
		if (!inDay(n.time, d0, d1)) continue;
		out.push({
			id: n.id,
			collection: 'notes',
			time: fmtT(n.time),
			sort: new Date(n.time).getTime(),
			icon: 'note',
			title: 'Заметка',
			detail: n.text,
			tone: 'dim'
		});
	}

	return out.sort((a, b) => b.sort - a.sort);
}

/** Сводка за день — для блока статистики */
export function daySummary(db, day, childId = db.activeChildId) {
	db = scoped(db, childId);
	const events = collectDayEvents(db, day);
	const sum = (pred) =>
		events.filter(pred).length;

	const sleepMs = (db.sleep || [])
		.filter((s) => s.end && s.start.slice(0, 10) === day)
		.reduce((a, s) => a + (new Date(s.end) - new Date(s.start)), 0);

	return {
		sleepMs,
		sleeps: sum((e) => e.icon === 'moon'),
		feeds: sum((e) => e.icon === 'breast' || e.icon === 'bottle'),
		diapers: sum((e) => e.icon === 'diaper'),
		symptoms: sum((e) => e.icon === 'warn'),
		baths: sum((e) => e.icon === 'bath')
	};
}
