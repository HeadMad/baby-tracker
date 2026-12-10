/**
 * StatsModule — ряды чисел для диаграмм вкладки «Отчёты».
 *
 * Одна функция на весь экран: база и список установленных модулей на входе,
 * готовые столбики на выходе. Подсчёт живёт здесь, а не в разметке — иначе
 * диаграммы разойдутся с лентой и текстом отчёта, где те же данные считаются
 * по-своему.
 */

import { addDays, dateToStr, startOfDay } from '../Date/date.js';
import { fmtDur } from '../Format/format.js';
import { iconOf, labelOf } from '../Modules/modules.js';

/** Запись активного ребёнка: чужие — мимо, записи без childId считаем общими */
const mine = (e, childId) => !childId || !e.childId || e.childId === childId;

/** Время попадает в день 'YYYY-MM-DD' (по местному времени) */
const inDay = (iso, day) => {
	if (!iso) return false;
	const d = new Date(iso);
	return !Number.isNaN(d.getTime()) && dateToStr(d) === day;
};

const list = (arr) => (Array.isArray(arr) ? arr : []);
const count = (arr, pred) => list(arr).filter(pred).length;

/** Минуты сна, начатого в этот день; незакрытая запись считается до текущего момента */
const sleepMinutes = (arr, day, childId, now) =>
	Math.round(
		list(arr)
			.filter((e) => inDay(e.start, day) && mine(e, childId))
			.reduce(
				(acc, e) =>
					acc + Math.max(0, (e.end ? new Date(e.end).getTime() : now) - new Date(e.start).getTime()),
				0
			) / 60000
	);

/**
 * Как считать значение за день для каждого типа модуля.
 * Нет записи — у модуля нет чисел (например «Напоминания» без дат), диаграмма не рисуется.
 */
const COUNTERS = {
	sleep: (db, day, { childId, now }) => sleepMinutes(db.sleep, day, childId, now),
	feed: (db, day, { childId }) => count(db.feedings, (e) => inDay(e.start, day) && mine(e, childId)),
	diaper: (db, day, { childId }) => count(db.diapers, (e) => inDay(e.time, day) && mine(e, childId)),
	bath: (db, day, { childId }) => count(db.baths, (e) => inDay(e.start, day) && mine(e, childId)),
	symptoms: (db, day, { childId }) => count(db.symptoms, (e) => inDay(e.time, day) && mine(e, childId)),
	restlessness: (db, day, { childId }) => count(db.restlessness, (e) => inDay(e.time, day) && mine(e, childId)),
	meals: (db, day) => count(db.meals, (e) => inDay(e.time, day)),
	notes: (db, day, { childId }) => count(db.notes, (e) => inDay(e.time, day) && mine(e, childId)),
	reminders: (db, day) => count(db.reminders, (e) => inDay(e.time, day)),
	meds: (db, day, { owner }) =>
		count(
			db.medLogs,
			(e) => inDay(e.time, day) && (e.owner === 'parent' || e.owner === 'mom' ? 'parent' : 'child') === owner
		),
	water: (db, day) => Number(db.water?.[day]) || 0,
	generic: (db, day) => count(db.generic, (e) => inDay(e.time, day))
};

/** Оформление: цвет столбиков и подпись итога за период */
const LOOKS = {
	sleep: { tone: 'lav', unit: 'мин', total: (v) => `всего ${fmtDur(v * 60000)}` },
	feed: { tone: 'accent', unit: 'раз' },
	diaper: { tone: 'mint', unit: 'раз' },
	bath: { tone: 'info', unit: 'раз' },
	symptoms: { tone: 'danger', unit: 'раз' },
	restlessness: { tone: 'lav', unit: 'раз' },
	meals: { tone: 'accent', unit: 'раз' },
	notes: { tone: 'dim', unit: 'шт' },
	reminders: { tone: 'info', unit: 'шт' },
	meds: { tone: 'mint', unit: 'раз' },
	water: { tone: 'info', unit: 'стк' },
	generic: { tone: 'dim', unit: 'шт' }
};

/**
 * Диаграммы по установленным модулям.
 *
 * @param {object} db база трекера
 * @param {Array<object>} modules установленные модули в нужном порядке
 * @param {number} days сколько дней показывать (по умолчанию 7)
 * @returns {Array<{key:string,title:string,icon:string,tone:string,unit:string,
 *   points:Array<{date:string,label:string,value:number}>,total:number,totalLabel:string}>}
 */
export function reportCharts(db, modules, days = 7) {
	if (!db) return [];
	const now = Date.now();
	const today = startOfDay(new Date());
	const dates = [];
	for (let i = days - 1; i >= 0; i--) dates.push(dateToStr(addDays(today, -i)));

	return (modules || [])
		.map((m) => {
			const counter = COUNTERS[m.type];
			const look = LOOKS[m.type];
			if (!counter || !look) return null;

			const ctx = {
				childId: db.activeChildId || null,
				now,
				// у аптечки два экземпляра модуля — ребёнка и родителя: приёмы считаем раздельно
				owner: m.settings?.owner || (m.block === 'parent' ? 'parent' : 'child')
			};

			const points = dates.map((d) => ({
				date: d,
				label: new Date(d + 'T12:00:00').toLocaleDateString('ru-RU', { weekday: 'short' }),
				value: counter(db, d, ctx)
			}));
			const total = points.reduce((a, p) => a + p.value, 0);

			/*
			 * Аптечка есть в двух экземплярах — у ребёнка и у родителя. Без уточнения
			 * на экране оказывались два графика с одинаковым заголовком «Лекарства»,
			 * и было не понять, где чьи приёмы. Чей это график — видно по owner модуля.
			 */
			const owner = m.settings?.owner || (m.block === 'parent' ? 'parent' : 'child');
			const base = labelOf(m);
			const title = m.type === 'meds' ? `${base} · ${owner === 'parent' ? 'родитель' : 'ребёнок'}` : base;

			return {
				key: m.id,
				title,
				icon: iconOf(m),
				tone: look.tone,
				unit: look.unit,
				points,
				total,
				totalLabel: look.total ? look.total(total) : `всего ${total}`
			};
		})
		.filter(Boolean);
}
