/**
 * DiaryModule — сборка ленты событий за день.
 * Чистая функция: (db, 'YYYY-MM-DD') → отсортированный массив элементов ленты.
 * Здесь же реализована связка «симптом ← еда и лекарства мамы за 2–12 ч до него».
 */

import { parseDate, fmtT } from '../Date/index.js';
import { fmtDur } from '../Format/index.js';
import { DIAPER, CONSISTENCY, MEAL, RESTLESS, symptomMeta } from '../Db/index.js';

const LINK_FROM_MS = 2 * 3600 * 1000;
const LINK_TO_MS = 12 * 3600 * 1000;

/* ── Возможные триггеры беспокойства ──
   Смотрим назад от эпизода: еда родителя и лекарства (мамы и малыша).
   Нижняя граница 30 минут — раньше просто не успевает проявиться. */
const CAUSE_FROM_MS = 30 * 60 * 1000;

/** Кто и что: подписи для ленты и отчёта */
const CAUSE_KIND = {
	meal: 'еда мамы',
	medParent: 'лекарство мамы',
	medChild: 'лекарство малыша'
};

/**
 * Записи за окно до эпизода, отсортированные от близких к далёким.
 * @param {object} db база трекера
 * @param {number} t момент эпизода в мс
 * @returns {Array<{kind:string,label:string,time:string,at:number}>}
 */
export function causesFor(db, t) {
	const out = [];
	const push = (kind, label, iso) => {
		const at = new Date(iso).getTime();
		const dt = t - at;
		if (dt >= CAUSE_FROM_MS && dt <= LINK_TO_MS) {
			out.push({ kind, label: String(label || '').trim() || 'без названия', time: fmtT(iso), at });
		}
	};

	for (const m of db.meals || []) push('meal', m.products || MEAL[m.mealType]?.label, m.time);

	for (const l of db.medLogs || []) {
		const parent = l.owner === 'parent' || l.owner === 'mom';
		push(parent ? 'medParent' : 'medChild', medSource(db, l.owner).find((m) => m.id === l.medId)?.name, l.time);
	}

	return out.sort((a, b) => b.at - a.at);
}

/** Строка для ленты: «еда мамы: овсянка (12:30)» */
/**
 * Аптечка по владельцу записи. `owner` в логах бывает 'child' | 'parent' | 'mom'
 * (последнее — legacy v1), поэтому и источник, и подпись берём из одного правила.
 */
export function medSource(db, owner) {
	const parent = owner === 'parent' || owner === 'mom';
	if (!parent) return db.medsChild || [];
	/* Пустой массив — это тоже «нет данных», иначе аптечка v1 (medsMom) не видна */
	return db.medsParent?.length ? db.medsParent : db.medsMom || [];
}

export function causeLine(c) {
	return `${CAUSE_KIND[c.kind] || 'запись'}: ${c.label} (${c.time})`;
}

/* Коллекции, привязанные к ребёнку: в ленте показываем только его записи */
const SCOPED = ['sleep', 'feedings', 'diapers', 'baths', 'symptoms', 'restlessness', 'medsChild', 'medsParent', 'meals', 'notes', 'generic'];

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
			detail: [m.products, m.isNew ? 'новый продукт' : ''].filter(Boolean).join(' · ') || 'приём пищи',
			tone: 'info'
		});
	}

	for (const l of db.medLogs || []) {
		if (!inDay(l.time, d0, d1)) continue;
		const parent = l.owner === 'parent' || l.owner === 'mom';
		const med = medSource(db, l.owner).find((m) => m.id === l.medId);
		out.push({
			id: l.id,
			collection: 'medLogs',
			time: fmtT(l.time),
			sort: new Date(l.time).getTime(),
			icon: 'pill',
			title: `${parent ? 'Мама' : 'Малыш'} · ${med?.name || 'препарат'}`,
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
				const med = medSource(db, l.owner).find((m) => m.id === l.medId);
				const parent = l.owner === 'parent' || l.owner === 'mom';
				linked.push(`${parent ? 'мама' : 'малыш'}: ${med?.name || 'препарат'} (${fmtT(l.time)})`);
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

	for (const r of db.restlessness || []) {
		if (!inDay(r.time, d0, d1)) continue;
		const t = new Date(r.time).getTime();
		const causes = causesFor(db, t);
		const meta = RESTLESS[r.level] || RESTLESS.mid;
		const lines = causes.map(causeLine);
		/* Ближайшее по времени — самое вероятное: остальное остаётся в списке причин */
		const guess = causes.length ? `возможно, ${CAUSE_KIND[causes[0].kind]}: ${causes[0].label}` : '';
		out.push({
			id: r.id,
			collection: 'restlessness',
			time: fmtT(r.time),
			sort: t,
			icon: 'warn',
			title: `Беспокойство · ${meta.label.toLowerCase()}`,
			detail: [r.note, ...lines].filter(Boolean).join(' · ') || 'за 12 ч до эпизода еды и лекарств не отмечено',
			tone: meta.color,
			links: lines,
			guess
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
