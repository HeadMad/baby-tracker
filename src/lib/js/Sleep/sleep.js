/**
 * SleepModule — цепочки сна и бодрствования для подписи таймера.
 *
 * Каждое нажатие «Уложить» / «Проснулся» — отдельная запись. Пятиминутная граница больше не склеивает
 * и не выбрасывает записи: короткое бодрствование между снами и короткое засыпание посреди бодрствования
 * остаются в дневнике как есть, а карточка говорит о них словами — «спит с …, иногда просыпалась»,
 * «бодрствует с …, иногда засыпала» — и ведёт ссылкой на дневник, отфильтрованный по этому промежутку.
 *
 * Поэтому здесь только чтение: функции собирают из `db.sleep` то окно, которое сейчас показывают
 * подпись и ссылка. Данные не меняются, `wakePausedMs` больше не нужен — он копился именно потому,
 * что короткие записи удалялись.
 *
 * Окно (`start`) — это начало цепочки, а не последней записи: таймер считает от него, чтобы
 * «спит с 07:00» и цифры не противоречили друг другу. `pausedMs` — сумма перерывов внутри цепочки:
 * их вычитает таймер, иначе короткие просыпания засчитывались бы как сон, а короткие засыпания —
 * как бодрствование.
 */

/** Граница «это ещё не событие»: пять минут в обе стороны */
export const SHORT_MS = 5 * 60 * 1000;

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
 * Идём назад от открытой записи, пока перерыв между снами короче пяти минут: такой перерыв —
 * «иногда просыпалась», а не конец сна. Начало цепочки отдаётся как `start`.
 *
 * @param {object} db база трекера
 * @param {string} [childId] ребёнок; по умолчанию активный
 * @returns {{start:string,pausedMs:number,blips:number}|null} null — сон сейчас не идёт
 */
export function sleepSession(db, childId = db?.activeChildId) {
	const list = records(db, childId);

	let i = list.length - 1;
	while (i >= 0 && list[i].to !== null) i--;
	if (i < 0) return null;

	let start = list[i].from;
	let pausedMs = 0;
	let blips = 0;

	for (let k = i - 1; k >= 0; k--) {
		const gap = list[k + 1].from - list[k].to;
		if (!(gap >= 0 && gap < SHORT_MS)) break;
		start = list[k].from;
		pausedMs += gap;
		blips++;
	}

	return { start: new Date(start).toISOString(), pausedMs, blips };
}

/**
 * Текущее бодрствование вместе с короткими засыпаниями посреди него.
 *
 * Идём назад от последнего закрытого сна, пока сны короче пяти минут: такой сон — «иногда засыпала»,
 * а не начало нового сна. Начало цепочки — конец последнего настоящего сна.
 *
 * @param {object} db база трекера
 * @param {string} [childId] ребёнок; по умолчанию активный
 * @returns {{start:string,pausedMs:number,blips:number}|null} null — закрытых снов ещё нет
 */
export function wakeSession(db, childId = db?.activeChildId) {
	const list = records(db, childId).filter((s) => s.to !== null);
	if (!list.length) return null;

	let start = list[list.length - 1].to;
	let pausedMs = 0;
	let blips = 0;

	for (let k = list.length - 1; k >= 0; k--) {
		const dur = list[k].to - list[k].from;
		if (dur >= SHORT_MS) {
			start = list[k].to;
			break;
		}
		pausedMs += dur;
		blips++;
		/* Все сны короткие — бодрствование начинается с первого из них */
		if (k === 0) start = list[0].from;
	}

	return { start: new Date(start).toISOString(), pausedMs, blips };
}
