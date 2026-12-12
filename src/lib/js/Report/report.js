/**
 * ReportModule — сборка текстового отчёта для педиатра за последние N дней.
 * Чистая функция: db + дни на входе, строка на выходе.
 */

import { addDays, dateToStr, fmtT, parseDate, startOfDay } from '../Date/date.js';
import { fmtDur } from '../Format/format.js';
import { DIAPER, CONSISTENCY, MEAL, symptomMeta } from '../Db/db.js';
import { findMed } from '../Diary/diary.js';

const within = (iso, from, to) => {
	const t = new Date(iso).getTime();
	return t >= from.getTime() && t <= to.getTime();
};

const sumDur = (list) =>
	list.reduce((acc, e) => acc + (e.end ? new Date(e.end) - new Date(e.start) : 0), 0);

/**
 * @param {object} db база трекера
 * @param {number} days сколько дней включить (по умолчанию 3)
 * @returns {string} готовый к вставке текст
 */
export function buildDoctorReport(db, days = 3) {
	const today = startOfDay(new Date());
	const from = startOfDay(addDays(today, -(days - 1)));
	const to = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);
	const lines = [];
	// профиль ребёнка — единственный источник имени и даты рождения;
	// settings.babyName остаётся для баз, восстановленных из старых бэкапов
	const child =
		(db.children || []).find((c) => c.id === db.activeChildId) || (db.children || [])[0] || null;
	const name = child?.name || db.settings?.babyName || 'Малыш';
	const birthDate = child?.birthDate || db.settings?.birthDate || null;

	lines.push(`ОТЧЁТ ДЛЯ ПЕДИАТРА`);
	lines.push(`Ребёнок: ${name}`);
	if (birthDate) {
		lines.push(`Дата рождения: ${parseDate(birthDate).toLocaleDateString('ru-RU')}`);
	}
	lines.push(
		`Период: ${from.toLocaleDateString('ru-RU')} — ${to.toLocaleDateString('ru-RU')} (${days} дн.)`
	);
	lines.push('');

	for (let i = 0; i < days; i++) {
		const day = addDays(from, i);
		const dayStr = dateToStr(day);
		const d0 = parseDate(dayStr);
		const d1 = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59, 999);
		/* noReport — запись вручную исключена родителем из отчёта: её нет ни в числах, ни в деталях */
		const pick = (list, field = 'time') =>
			(list || []).filter((e) => !e.noReport && within(e[field], d0, d1));

		const sleeps = pick(db.sleep, 'start');
		const feeds = pick(db.feedings, 'start');
		const diapers = pick(db.diapers);
		const symptoms = pick(db.symptoms);
		const baths = pick(db.baths, 'start');
		const meals = pick(db.meals);
		const medLogs = pick(db.medLogs);

		const breast = feeds.filter((f) => f.mode === 'breast');
		const bottle = feeds.filter((f) => f.mode === 'bottle');
		const bottleMl = bottle.reduce((a, f) => a + (f.volume || 0), 0);
		const byType = (t) => diapers.filter((d) => d.type === t).length;

		lines.push(`— ${dayStr} (${day.toLocaleDateString('ru-RU', { weekday: 'short' })})`);
		lines.push(
			`  Сон: ${sleeps.length} период(ов), всего ${fmtDur(sumDur(sleeps))}`
		);
		lines.push(
			`  Кормления: ${feeds.length} (грудь ${breast.length}, бутылочка ${bottle.length}${
				bottleMl ? `, ${bottleMl} мл` : ''
			})`
		);
		if (feeds.length) {
			lines.push(
				`    · ${feeds
					.map((f) =>
						f.mode === 'bottle'
							? `${fmtT(f.start)} бутылочка ${f.volume || 0} мл (${f.content === 'formula' ? 'смесь' : 'молоко'})`
							: `${fmtT(f.start)} грудь ${f.side === 'left' ? 'левая' : f.side === 'right' ? 'правая' : '—'}${f.end ? ` (${fmtDur(new Date(f.end) - new Date(f.start) - (f.pausedMs || 0))})` : ' (активно)'}`
					)
					.join(', ')}`
			);
		}
		lines.push(
			`  Подгузники: ${diapers.length} — мокрых ${byType('pee') || 0}, грязных ${byType('poo') || 0}, смешанных ${byType('mixed') || 0}`
		);
		const cons = diapers.filter((d) => d.consistency).map((d) => CONSISTENCY[d.consistency]?.label);
		if (cons.length) lines.push(`    · стул: ${[...new Set(cons)].join(', ')}`);
		if (baths.length) lines.push(`  Купание: ${baths.length}×`);
		if (symptoms.length) {
			lines.push(`  Симптомы: ${symptoms.map((s) => `${symptomMeta(s).label} в ${fmtT(s.time)}`).join('; ')}`);
		}
		if (medLogs.length) {
			const names = medLogs.map((l) => {
				const med = findMed(db, l.medId);
				const name = med?.name || l.label || 'препарат';
				const dose = med?.dose || l.dose || '';
				return `${name}${dose ? ` (${dose})` : ''} в ${fmtT(l.time)}`;
			});
			lines.push(`  Лекарства: ${names.join('; ')}`);
		}
		if (meals.length) {
			lines.push(
				`  Питание мамы: ${meals.map((m) => `${m.products || MEAL[m.mealType]?.label} в ${fmtT(m.time)}`).join('; ')}`
			);
		}

		lines.push('');
	}

	const keep = (e) => !e.noReport;
	const totals = {
		sleepMs: sumDur((db.sleep || []).filter((e) => keep(e) && within(e.start, from, to))),
		feeds: (db.feedings || []).filter((e) => keep(e) && within(e.start, from, to)).length,
		diapers: (db.diapers || []).filter((e) => keep(e) && within(e.time, from, to)).length
	};

	/* Отчёт неполный — врач должен это видеть, а не догадываться по округлым числам */
	const skipped = (list, field = 'time') =>
		(list || []).filter((e) => e.noReport && within(e[field], from, to)).length;
	const skippedTotal = [
		skipped(db.sleep, 'start'),
		skipped(db.feedings, 'start'),
		skipped(db.diapers),
		skipped(db.symptoms),
		skipped(db.baths, 'start'),
		skipped(db.meals),
		skipped(db.medLogs)
	].reduce((a, n) => a + n, 0);
	const dayCount = days;
	lines.push(
		`Итого в сутки: сон ≈ ${fmtDur(totals.sleepMs / dayCount)}, кормлений ${(totals.feeds / dayCount).toFixed(1)}, подгузников ${(totals.diapers / dayCount).toFixed(1)}`
	);
	if (skippedTotal) lines.push(`Не включено по просьбе родителя: ${skippedTotal} запис(ей).`);
	lines.push('');
	lines.push(`Отчёт подготовлен приложением «Малыш» (данные с устройства родителя).`);

	return lines.join('\n');
}
