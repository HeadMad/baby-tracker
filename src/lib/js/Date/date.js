/**
 * DateModule — чистые функции работы с датами.
 * Все функции без побочных эффектов: одна и та же дата на входе — один и тот же результат.
 */

const pad2 = (n) => String(n).padStart(2, '0');

/** Date → 'YYYY-MM-DD' (локальная зона) */
export function dateToStr(d) {
	return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** 'YYYY-MM-DD' → Date (локальная полночь) */
export function parseDate(s) {
	const [y, m, d] = String(s).split('-').map(Number);
	return new Date(y, m - 1, d);
}

export function addDays(d, n) {
	return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds());
}

export function startOfDay(d) {
	return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function endOfDay(d) {
	return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

export const todayStr = () => dateToStr(new Date());

/** ISO-метка события → день 'YYYY-MM-DD' */
export const eventDay = (iso) => dateToStr(new Date(iso));

export const isDateStr = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

export const validDate = (v) => v !== null && v !== undefined && !Number.isNaN(new Date(v).getTime());

/** 'HH:MM' */
export const clockStr = (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

/** ISO → 'HH:MM' */
export const fmtT = (iso) => clockStr(new Date(iso));

/** ISO → 'дд.мм.гггг' */
export function dateRu(s) {
	try {
		return parseDate(s).toLocaleDateString('ru-RU');
	} catch {
		return String(s);
	}
}

/** 'YYYY-MM-DD' → 'пн' */
export const dayLab = (s) => parseDate(s).toLocaleDateString('ru-RU', { weekday: 'short' });

/** 'YYYY-MM-DD' → '8 декабря, понедельник' */
export const fmtDateHuman = (s) =>
	parseDate(s).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'long' });

/** Разница в целых днях между двумя 'YYYY-MM-DD' */
export function daysBetween(a, b) {
	return Math.round((parseDate(b) - parseDate(a)) / 86400000);
}

/** Последние n дней (включая сегодня), от старого к новому */
export function lastDays(n) {
	const out = [];
	for (let i = n - 1; i >= 0; i--) out.push(dateToStr(addDays(new Date(), -i)));
	return out;
}

/** Все ISO-метки события попадают в интервал [from, to] */
export const toMs = (iso) => new Date(iso).getTime();
