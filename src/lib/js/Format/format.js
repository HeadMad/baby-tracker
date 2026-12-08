/**
 * FormatModule — форматирование чисел и длительностей для интерфейса (ru-RU).
 */

const pad2 = (n) => String(n).padStart(2, '0');

/** Русское склонение: plural(3, 'час', 'часа', 'часов') → 'часа' */
export function plural(n, one, few, many) {
	const abs = Math.abs(n) % 100;
	const tail = abs % 10;
	if (abs > 10 && abs < 20) return many;
	if (tail > 1 && tail < 5) return few;
	if (tail === 1) return one;
	return many;
}

/** Длительность в мс → 'Ч:ММ' (для таймеров) */
export function fmtClock(ms) {
	const total = Math.max(0, Math.floor(ms / 1000));
	const h = Math.floor(total / 3600);
	const m = Math.floor((total % 3600) / 60);
	const s = total % 60;
	return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${m}:${pad2(s)}`;
}

/** Длительность в мс → '1 ч 20 мин' / '45 мин' */
export function fmtDur(ms) {
	const total = Math.max(0, Math.floor(ms / 1000));
	const h = Math.floor(total / 3600);
	const m = Math.floor((total % 3600) / 60);
	if (h > 0) return `${h} ч ${pad2(m)} мин`;
	return `${m} мин`;
}

/** Сумма мс → '12 ч 05 мин' */
export const fmtDurTotal = (ms) => fmtDur(ms);

/** Возраст по дате рождения → '2 недели' / '1 мес 3 нед' / '45 дней' */
export function ageLabel(birthDate, today = new Date()) {
	if (!birthDate) return '—';
	const [y, m, d] = String(birthDate).split('-').map(Number);
	const b = new Date(y, m - 1, d);
	if (Number.isNaN(b.getTime())) return '—';
	const days = Math.max(0, Math.floor((new Date(today.getFullYear(), today.getMonth(), today.getDate()) - b) / 86400000));
	if (days === 0) return 'сегодня';
	if (days < 14) return `${days} ${plural(days, 'день', 'дня', 'дней')}`;
	const weeks = Math.floor(days / 7);
	if (weeks < 9) return `${weeks} ${plural(weeks, 'неделя', 'недели', 'недель')}`;
	const months = Math.floor(days / 30.44);
	const restWeeks = Math.floor((days - months * 30.44) / 7);
	const tail = restWeeks > 0 ? ` ${restWeeks} нед` : '';
	return `${months} ${plural(months, 'месяц', 'месяца', 'месяцев')}${tail}`;
}

/** Число → '1 250' */
export const num = (v) => new Intl.NumberFormat('ru-RU').format(v);
