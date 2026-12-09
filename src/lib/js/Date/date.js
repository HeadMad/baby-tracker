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

/**
 * 'YYYY-MM-DD' + 'HH:MM' → ISO в локальной зоне устройства.
 * Пустые/битые поля не гадаем: дата обязательна, время без минут считается 09:00.
 */
export function toIso(dateStr, timeStr) {
	if (!isDateStr(dateStr)) return null;
	/* пустое время — это 09:00, а не полночь: Number('') === 0 дал бы 00:00 */
	const raw = String(timeStr || '').trim();
	const [h, m] = raw ? raw.split(':').map(Number) : [];
	const d = parseDate(dateStr);
	d.setHours(Number.isFinite(h) ? h : 9, Number.isFinite(m) ? m : 0, 0, 0);
	return d.toISOString();
}

/**
 * Первая точка серии не раньше now: то же локальное время, но не в прошлом.
 * Нужна на сохранении — серия отсчитывается от указанной даты, а не от «сейчас».
 */
export function repeatFrom(timeIso, now = Date.now()) {
	const start = new Date(timeIso);
	if (Number.isNaN(start.getTime())) return null;
	const d = new Date(start.getTime());
	while (d.getTime() <= now) d.setDate(d.getDate() + 1);
	return d.toISOString();
}

/**
 * Следующее наступление после указанного — всегда на сутки вперёд, даже если
 * текущее ещё не наступило. Нужна на отметке «сделано»: прожитый раз не должен
 * оставаться на месте только потому, что время ещё не пришло.
 */
export function repeatNext(timeIso, now = Date.now()) {
	const start = new Date(timeIso);
	if (Number.isNaN(start.getTime())) return null;
	const d = new Date(start.getTime());
	do {
		d.setDate(d.getDate() + 1);
	} while (d.getTime() <= now);
	return d.toISOString();
}

/**
 * Значение по умолчанию для новой формы: now + stepMin, секунды срезаны,
 * минуты подняты до ближайших пяти — ровное время вместо «14:37».
 */
export function upcomingSlot(stepMin = 30, now = Date.now()) {
	const d = new Date(now + stepMin * 60000);
	d.setSeconds(0, 0);
	d.setMinutes(Math.ceil(d.getMinutes() / 5) * 5);
	return { date: dateToStr(d), time: clockStr(d) };
}
