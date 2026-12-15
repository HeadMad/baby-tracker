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
 * События за день.
 * @param {object} db
 * @param {string} day 'YYYY-MM-DD'
 * @returns {Array<{id:string,time:string,sort:number,icon:string,title:string,detail:string,tone:string,links?:string[]}>}
 */
export function collectDayEvents(db, day, childId = db.activeChildId) {
	const d = parseDate(day);
	const from = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
	const to = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
	return collectRangeEvents(db, from.getTime(), to.getTime(), childId);
}

/**
 * События за произвольный промежуток — то, что приходит фильтром из адресной строки
 * (`?from=…&to=…`, см. `rangeWindow`). Поток тот же, что и за день, только границы другие:
 * промежуток может тянуться через полночь, поэтому «день» здесь не участвует вообще.
 * @param {object} db база трекера
 * @param {number} fromMs начало окна, мс
 * @param {number} toMs конец окна, мс
 * @param {string} [childId] ребёнок; по умолчанию активный
 * @returns {Array<{id:string,time:string,sort:number,icon:string,title:string,detail:string,tone:string,links?:string[]}>}
 */
export function collectRangeEvents(db, fromMs, toMs, childId = db.activeChildId) {
	db = scoped(db, childId);
	const d0 = new Date(fromMs);
	const d1 = new Date(toMs);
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

/* ─────────────────────────────── окно из адресной строки ───────────────────────────────
   Фильтр по времени живёт только в query: `?from=2025-12-14T10:00&to=2025-12-14T12:20&c=sleep`.
   Так подпись «спит с 07:00, иногда просыпалась» в карточке сна становится ссылкой на дневник,
   а страница остаётся той же самой — без новых органов управления и без своего состояния.
   Правила окна:
     • заданы оба конца  — берём как есть (если перепутаны, меняем местами);
     • только начало     — до текущего момента;
     • только конец      — от самой ранней записи в базе до заданного;
     • ничего не задано  — окна нет, страница показывает день (по умолчанию сегодняшний). */

/**
 * Точка времени из query. Понимает два вида: `HH:MM` (сегодня) и `YYYY-MM-DDTHH:MM` — именно
 * его отдаёт `formatPoint`, поэтому ссылка из карточки открывается обратно в то же окно.
 * @param {string|null|undefined} value значение из query
 * @param {number} [now] от чего считать сегодняшний день
 * @returns {number|null} мс или null, если строку не разобрать
 */
export function parsePoint(value, now = Date.now()) {
	if (typeof value !== 'string') return null;
	const raw = value.trim();
	if (!raw) return null;

	if (/^\d{1,2}:\d{2}$/.test(raw)) {
		const [h, m] = raw.split(':').map(Number);
		if (h > 23 || m > 59) return null;
		const d = new Date(now);
		d.setHours(h, m, 0, 0);
		return d.getTime();
	}

	const t = Date.parse(raw);
	return Number.isFinite(t) ? t : null;
}

/**
 * Мс в `YYYY-MM-DDTHH:MM` по местному времени — обратный к `parsePoint` и без экранирования
 * в адресе. ISO-строка браузера здесь не годится: она в UTC и сдвинула бы окно на часовой пояс.
 * @param {number} ms момент времени
 * @returns {string} 'YYYY-MM-DDTHH:MM'
 */
export function formatPoint(ms) {
	const d = new Date(ms);
	const p = (n) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/**
 * Самая ранняя запись ребёнка — «начало ведения дневника». Нужна, когда в query задан только
 * конец: история могла начаться месяц назад, и начинать окно с сегодняшнего утра неверно.
 * @param {object} db база трекера
 * @param {string} [childId] ребёнок; по умолчанию активный
 * @returns {number|null} мс или null, если записей ещё нет
 */
export function firstRecordMs(db, childId = db.activeChildId) {
	const sc = scoped(db, childId);
	const times = [];
	const push = (v) => {
		const t = v ? Date.parse(v) : NaN;
		if (Number.isFinite(t)) times.push(t);
	};

	for (const s of sc.sleep || []) push(s.start);
	for (const f of sc.feedings || []) push(f.start);
	for (const x of sc.diapers || []) push(x.time);
	for (const m of sc.meals || []) push(m.time);
	for (const l of sc.medLogs || []) push(l.time);
	for (const s of sc.symptoms || []) push(s.time);
	for (const b of sc.baths || []) push(b.start);
	for (const n of sc.notes || []) push(n.time);
	for (const r of sc.reminders || []) {
		push(r.time);
		push(r.doneAt);
	}

	return times.length ? Math.min(...times) : null;
}

/**
 * Окно фильтра из query-строк — то, что видит страница. null означает «диапазона нет, работаем днём».
 * @param {object} db база трекера
 * @param {string|null|undefined} fromRaw '?from='
 * @param {string|null|undefined} toRaw '?to='
 * @param {number} [now] текущий момент; он же конец окна, если конец не задан
 * @returns {{from:number,to:number}|null} границы окна в мс
 */
export function rangeWindow(db, fromRaw, toRaw, now = Date.now()) {
	const from = parsePoint(fromRaw, now);
	const to = parsePoint(toRaw, now);
	if (from === null && to === null) return null;

	const a = from ?? firstRecordMs(db);
	const b = to ?? now;

	/* Пустая база и заданный конец: показывать нечего, окно схлопывается в точку */
	if (a === null) return { from: b, to: b };

	return { from: Math.min(a, b), to: Math.max(a, b) };
}
