/**
 * DiaryModule — сборка ленты событий за день.
 * Чистая функция: (db, 'YYYY-MM-DD') → отсортированный массив элементов ленты.
 * Здесь же реализована связка «симптом ← еда и лекарства мамы за 2–12 ч до него».
 */

import { parseDate, fmtT } from '../Date/index.js';
import { fmtDur } from '../Format/index.js';
import { DIAPER, CONSISTENCY, MEAL, symptomMeta } from '../Db/index.js';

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
		push(parent ? 'medParent' : 'medChild', findMed(db, l.medId)?.name || l.label, l.time);
	}

	return out.sort((a, b) => b.at - a.at);
}

/** Строка для ленты: «еда мамы: овсянка (12:30)» */
/**
 * Препарат по id записи приёма. Ищем во всех аптечках, а не только в «своей» по owner:
 * запись могла остаться после смены ребёнка или удаления препарата, и тогда имя
 * берём из самой записи (`label`) — оно копируется туда при отметке приёма.
 */
export function findMed(db, medId) {
	if (!medId) return null;
	for (const list of [db.medsChild, db.medsParent, db.medsMom]) {
		const med = (list || []).find((m) => m.id === medId);
		if (med) return med;
	}
	return null;
}

export function causeLine(c) {
	return `${CAUSE_KIND[c.kind] || 'запись'}: ${c.label} (${c.time})`;
}

/* Коллекции, привязанные к ребёнку: в ленте показываем только его записи */
/* Аптечки здесь намеренно нет: это справочник, а не событие дня — фильтр по ребёнку
   спрятал бы препарат от записи приёма, сделанной до смены профиля */
const SCOPED = ['sleep', 'feedings', 'diapers', 'baths', 'symptoms', 'meals', 'notes', 'generic'];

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

	/**
	 * Приём пищи и приём лекарства в форме элемента ленты. Билдеры общие для двух мест:
	 * список дня и причины симптома — иначе подпись записи пришлось бы держать в двух копиях.
	 */
	const mealEvent = (m) => ({
		id: m.id,
		collection: 'meals',
		time: fmtT(m.time),
		sort: new Date(m.time).getTime(),
		icon: 'food',
		title: `Мама · ${MEAL[m.mealType]?.label || 'приём пищи'}`,
		detail: [m.products, m.isNew ? 'новый продукт' : ''].filter(Boolean).join(' · ') || 'приём пищи',
		tone: 'info'
	});

	/* Название — главное в строке приёма, поэтому оно в заголовке; в деталях только доза,
	   иначе там появлялось бессмысленное «приём препарата». Имя берём из аптечки, а если
	   препарат уже удалён — из снимка в самой записи */
	const medEvent = (l) => {
		const parent = l.owner === 'parent' || l.owner === 'mom';
		const med = findMed(db, l.medId);
		const name = med?.name || l.label || 'препарат';
		return {
			id: l.id,
			collection: 'medLogs',
			time: fmtT(l.time),
			sort: new Date(l.time).getTime(),
			icon: 'pill',
			title: `${parent ? 'Мама' : 'Малыш'} · ${name}`,
			detail: med?.dose || l.dose || '',
			tone: 'mint'
		};
	};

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
					? fmtDur(new Date(f.end) - new Date(f.start) - (f.pausedMs || 0))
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
		out.push(mealEvent(m));
	}

	for (const l of db.medLogs || []) {
		if (!inDay(l.time, d0, d1)) continue;
		out.push(medEvent(l));
	}

	for (const s of db.symptoms || []) {
		if (!inDay(s.time, d0, d1)) continue;
		const t = new Date(s.time).getTime();
		/* Причины отдаём записями, а не строкой: лента показывает ссылку, а сами записи
		   раскрываются под симптомом. Порядок — от ближней к дальней */
		const causes = [];
		for (const m of db.meals || []) {
			const dt = t - new Date(m.time).getTime();
			if (dt >= LINK_FROM_MS && dt <= LINK_TO_MS) causes.push(mealEvent(m));
		}
		for (const l of db.medLogs || []) {
			const dt = t - new Date(l.time).getTime();
			if (dt >= LINK_FROM_MS && dt <= LINK_TO_MS) causes.push(medEvent(l));
		}
		causes.sort((a, b) => b.sort - a.sort);
		out.push({
			id: s.id,
			collection: 'symptoms',
			time: fmtT(s.time),
			sort: t,
			icon: 'warn',
			title: symptomMeta(s).label,
			detail: causes.length ? '' : 'за 2–12 ч до симптома еды и лекарств не отмечено',
			tone: symptomMeta(s).color,
			causes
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

	/**
	 * Напоминания в ленте — планы, а не случившееся, поэтому строка ведёт себя иначе: из дневника
	 * её нельзя править или удалять (`readonly`), а отметка «сделано» приходит из колокольчика и из
	 * модуля напоминаний — запись `db.reminders` одна на все экраны.
	 */
	const nowMs = Date.now();
	for (const r of db.reminders || []) {
		const due = new Date(r.time).getTime();
		const doneAt = r.doneAt ? new Date(r.doneAt).getTime() : 0;
		const perDay = r.repeat === 'daily' ? ' · ежедневно' : '';

		/* Выполненное сегодня показываем моментом выполнения: в хронологии дня это отдельное
		   событие, и именно оно подтверждает отметку из колокольчика. Смотрим на `doneAt`, а не на
		   `done`: у ежедневной серии флаг снимается, когда время уехало на завтра, отметка — остаётся */
		if (doneAt && inDay(r.doneAt, d0, d1)) {
			out.push({
				id: r.id,
				collection: 'reminders',
				readonly: true,
				time: fmtT(r.doneAt),
				sort: doneAt,
				icon: 'bell',
				title: r.title,
				detail: `напоминание · выполнено${perDay}`,
				tone: 'accent'
			});
			continue;
		}

		if (!inDay(r.time, d0, d1)) continue;
		out.push({
			id: r.id,
			collection: 'reminders',
			readonly: true,
			time: fmtT(r.time),
			sort: due,
			icon: 'bell',
			title: r.title,
			detail: due < nowMs ? `напоминание · не отмечено${perDay}` : `напоминание${perDay}`,
			tone: due < nowMs ? 'danger' : 'info'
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
