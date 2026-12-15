/**
 * SleepModule — цепочки сна и бодрствования для подписи таймера.
 *
 * Каждое нажатие «Уложить» / «Проснулся» — отдельная запись, и таймер каждый раз начинается с нуля.
 * Но короткий перерыв (< порога из настроек модуля) не должен выглядеть как начало нового состояния
 * в подписи: «спит с 10:00, иногда просыпалась» — это про весь сон целиком, включая три пробуждения
 * по две минуты. Поэтому здесь два разных начала:
 *
 *   • `timerStart` — начало последней записи, с него считает счётчик под карточкой;
 *   • `start`      — начало цепочки, оно же время в подписи и в ссылке на дневник.
 *
 * Цепочка сна идёт от сна, который начался после длинного бодрствования (≥ порога): назад от открытой
 * записи, пока перерыв между снами короче порога. Цепочка бодрствования идёт от конца последнего
 * длинного сна: назад от последнего закрытого сна, пока сны короче порога. `blips` — сколько коротких
 * перерывов внутри цепочки: если их нет, подпись говорит просто «спит с 10:00».
 *
 * Данные только читаются: записи не склеиваются и не выбрасываются, порог ничего не меняет в базе.
 */

/** Порог по умолчанию: пять минут. Меняется в настройках модуля «Сон» */
export const SHORT_MIN = 5;
export const SHORT_MS = SHORT_MIN * 60 * 1000;

/**
 * Минуты из настроек в миллисекунды с разумными границами.
 * @param {number|string} minutes значение поля «Короткий перерыв, мин»
 * @returns {number} мс; мусор в настройках даёт порог по умолчанию, а не нулевой порог
 */
export function shortMs(minutes) {
	const n = Number(minutes);
	if (!Number.isFinite(n) || n <= 0) return SHORT_MS;
	return Math.min(60, n) * 60 * 1000;
}

/**
 * Записи сна активного ребёнка, по возрастанию времени начала.
 * @param {object} db база трекера
 * @param {string} [childId] ребёнок; по умолчанию активный
 * @returns {Array<{from:number,to:number|null}>} мс; `to === null` — сон идёт
 */
function records(db, childId) {
	return (db?.sleep || [])
		.filter((s) => s && (!s.childId || s.childId === childId))
		.map((s) => ({ from: Date.parse(s.start), to: s.end ? Date.parse(s.end) : null }))
		.filter((s) => Number.isFinite(s.from) && (s.to === null || Number.isFinite(s.to)))
		.sort((a, b) => a.from - b.from);
}

/**
 * Текущий сон вместе с короткими пробуждениями перед ним.
 *
 * @param {object} db база трекера
 * @param {number} [limit] порог короткого перерыва, мс
 * @param {string} [childId] ребёнок; по умолчанию активный
 * @returns {{start:string,timerStart:string,blips:number}|null} null — сон сейчас не идёт
 */
export function sleepSession(db, limit = SHORT_MS, childId = db?.activeChildId) {
	const list = records(db, childId);

	let i = list.length - 1;
	while (i >= 0 && list[i].to !== null) i--;
	if (i < 0) return null;

	/* Начало цепочки: идём назад, пока перерыв между снами короче порога */
	let m = i;
	while (m > 0) {
		const gap = list[m].from - list[m - 1].to;
		if (!(gap >= 0 && gap < limit)) break;
		m--;
	}

	return {
		start: new Date(list[m].from).toISOString(),
		timerStart: new Date(list[i].from).toISOString(),
		blips: i - m
	};
}

/**
 * Текущее бодрствование вместе с короткими засыпаниями посреди него.
 *
 * @param {object} db база трекера
 * @param {number} [limit] порог короткого сна, мс
 * @param {string} [childId] ребёнок; по умолчанию активный
 * @returns {{start:string,timerStart:string,blips:number}|null} null — закрытых снов ещё нет
 */
export function wakeSession(db, limit = SHORT_MS, childId = db?.activeChildId) {
	const list = records(db, childId).filter((s) => s.to !== null);
	if (!list.length) return null;

	/* Последний длинный сон: его конец — начало бодрствования */
	let j = -1;
	for (let k = list.length - 1; k >= 0; k--) {
		if (list[k].to - list[k].from >= limit) {
			j = k;
			break;
		}
	}

	/* Все сны короткие — считать не от чего, кроме первого из них */
	const start = j >= 0 ? list[j].to : list[0].from;

	return {
		start: new Date(start).toISOString(),
		timerStart: new Date(list[list.length - 1].to).toISOString(),
		blips: list.length - 1 - j
	};
}
