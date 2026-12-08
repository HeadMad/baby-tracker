/**
 * TrackerState — единственный источник правды приложения.
 *
 * Владеет базой (localStorage, ключ baby_tracker_db_v1), мутациями событий
 * и производными значениями. Каждая мутация завершается persist() — запись
 * в localStorage ровно один раз, без вотчеров и скрытых сайд-эффектов.
 *
 * Наружу отдаётся синглтон через index.js.
 */

import { COLL, DB_KEY, defaultDb, migrate } from '$lib/js/Db/index.js';
import { readJson, removeKey, writeJson } from '$lib/js/Storage/index.js';
import { uid } from '$lib/js/Id/index.js';
import { dateToStr, todayStr } from '$lib/js/Date/index.js';

const nowIso = () => new Date().toISOString();

function bootstrap() {
	const raw = readJson(DB_KEY);
	if (!raw) return defaultDb();
	const migrated = migrate(raw);
	// на всякий случай сохраняем нормализованную версию
	writeJson(DB_KEY, migrated);
	return migrated;
}

export default function createTrackerState() {
	const db = $state(bootstrap());

	/** Единая точка записи в localStorage */
	function persist() {
		writeJson(DB_KEY, $state.snapshot(db));
	}

	/** Найти незакрытую запись коллекции */
	function open(collection, filter = () => true) {
		return db[collection].find((e) => !e.end && filter(e)) || null;
	}

	function touch(record) {
		record.updatedAt = nowIso();
		return record;
	}

	/* ------------------------------------------------------------
	   Настройки
	   ------------------------------------------------------------ */
	function patchSettings(patch) {
		Object.assign(db.settings, patch);
		persist();
	}

	function toggleModule(key) {
		db.settings.modules[key] = !db.settings.modules[key];
		persist();
	}

	/* ------------------------------------------------------------
	   Сон
	   ------------------------------------------------------------ */
	function sleepStart() {
		if (open('sleep')) return;
		const iso = nowIso();
		db.sleep.push(touch({ id: uid(), start: iso, end: null, updatedAt: iso }));
		persist();
	}

	function sleepStop() {
		const cur = open('sleep');
		if (!cur) return;
		cur.end = nowIso();
		touch(cur);
		persist();
	}

	/* ------------------------------------------------------------
	   Кормление
	   ------------------------------------------------------------ */
	function breastToggle(side) {
		const cur = open('feedings', (f) => f.mode === 'breast' && f.side === side);
		if (cur) {
			cur.end = nowIso();
			touch(cur);
		} else {
			const iso = nowIso();
			db.feedings.push(
				touch({ id: uid(), mode: 'breast', side, start: iso, end: null, volume: null, content: 'milk', updatedAt: iso })
			);
		}
		persist();
	}

	function addBottle(volume, content = 'milk') {
		const iso = nowIso();
		db.feedings.push(
			touch({
				id: uid(),
				mode: 'bottle',
				side: null,
				start: iso,
				end: iso,
				volume: Math.max(0, Math.round(volume || 0)),
				content: content === 'formula' ? 'formula' : 'milk',
				updatedAt: iso
			})
		);
		persist();
	}

	/* ------------------------------------------------------------
	   Подгузник и симптомы
	   ------------------------------------------------------------ */
	function addDiaper(type, consistency = null) {
		const iso = nowIso();
		db.diapers.push(touch({ id: uid(), type, consistency, time: iso, updatedAt: iso }));
		persist();
	}

	function addSymptom(type) {
		const iso = nowIso();
		db.symptoms.push(touch({ id: uid(), type, time: iso, updatedAt: iso }));
		persist();
	}

	/* ------------------------------------------------------------
	   Лекарства (ребёнок и мама)
	   ------------------------------------------------------------ */
	const medCollection = (owner) => (owner === 'mom' ? 'medsMom' : 'medsChild');

	function addMed(owner, { name, dose = '', schedule = '' }) {
		const iso = nowIso();
		db[medCollection(owner)].push(touch({ id: uid(), name, dose, schedule, reminderId: null, updatedAt: iso }));
		persist();
	}

	function removeMed(owner, id) {
		const key = medCollection(owner);
		db[key] = db[key].filter((m) => m.id !== id);
		persist();
	}

	/** Фиксирует факт приёма с точным временем */
	function takeMed(owner, medId) {
		const iso = nowIso();
		db.medLogs.push(touch({ id: uid(), medId, owner, time: iso, updatedAt: iso }));
		persist();
	}

	function medLogsToday(owner) {
		const day = todayStr();
		return db.medLogs.filter((l) => l.owner === owner && dateToStr(new Date(l.time)) === day);
	}

	/* ------------------------------------------------------------
	   Купание
	   ------------------------------------------------------------ */
	function bathStart() {
		if (open('baths')) return;
		const iso = nowIso();
		db.baths.push(touch({ id: uid(), start: iso, end: null, updatedAt: iso }));
		persist();
	}

	function bathStop() {
		const cur = open('baths');
		if (!cur) return;
		cur.end = nowIso();
		touch(cur);
		persist();
	}

	/* ------------------------------------------------------------
	   Питание мамы, вода, заметки
	   ------------------------------------------------------------ */
	function addMeal({ mealType = 'snack', products = '', isNew = false } = {}) {
		const iso = nowIso();
		db.meals.push(touch({ id: uid(), mealType, products, isNew, reaction: null, time: iso, updatedAt: iso }));
		persist();
	}

	function setMealReaction(id, reaction) {
		const meal = db.meals.find((m) => m.id === id);
		if (!meal) return;
		meal.reaction = reaction;
		touch(meal);
		persist();
	}

	function removeMeal(id) {
		db.meals = db.meals.filter((m) => m.id !== id);
		persist();
	}

	function waterAdd(delta) {
		const day = todayStr();
		const next = Math.min(40, Math.max(0, (db.water[day] || 0) + delta));
		db.water[day] = next;
		if (delta > 0) {
			db.settings.waterLastAt = nowIso();
			db.settings.waterRemindAt = nowIso();
		}
		persist();
		return next;
	}

	function addNote(text) {
		const clean = String(text || '').trim().slice(0, 2000);
		if (!clean) return;
		const iso = nowIso();
		db.notes.push(touch({ id: uid(), text: clean, time: iso, updatedAt: iso }));
		persist();
	}

	function updateNote(id, text) {
		const note = db.notes.find((n) => n.id === id);
		if (!note) return;
		note.text = String(text || '').slice(0, 2000);
		touch(note);
		persist();
	}

	function removeNote(id) {
		db.notes = db.notes.filter((n) => n.id !== id);
		persist();
	}

	/* ------------------------------------------------------------
	   Напоминания
	   ------------------------------------------------------------ */
	function addReminder({ title, time, repeat = 'once' }) {
		const iso = nowIso();
		db.reminders.push(
			touch({
				id: uid(),
				title,
				time: new Date(time).toISOString(),
				repeat,
				done: false,
				doneAt: null,
				lastNotifiedAt: null,
				createdAt: iso,
				updatedAt: iso
			})
		);
		persist();
	}

	function setReminderDone(id, done = true) {
		const r = db.reminders.find((x) => x.id === id);
		if (!r) return;
		r.done = done;
		r.doneAt = done ? nowIso() : null;
		touch(r);
		persist();
	}

	function markReminderNotified(id) {
		const r = db.reminders.find((x) => x.id === id);
		if (!r) return;
		r.lastNotifiedAt = nowIso();
		persist();
	}

	function removeReminder(id) {
		db.reminders = db.reminders.filter((r) => r.id !== id);
		persist();
	}

	/* ------------------------------------------------------------
	   Бэкап
	   ------------------------------------------------------------ */
	function exportBackup() {
		const data = JSON.stringify($state.snapshot(db), null, 2);
		const blob = new Blob([data], { type: 'application/json' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		const day = dateToStr(new Date());
		a.href = url;
		a.download = `baby-tracker-backup-${day}.json`;
		document.body.appendChild(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}

	/** @returns {{ok: boolean, error?: string}} */
	function importBackup(text) {
		try {
			const parsed = JSON.parse(String(text));
			const next = migrate(parsed);
			Object.assign(db, next);
			persist();
			return { ok: true };
		} catch (err) {
			return { ok: false, error: err instanceof Error ? err.message : 'неизвестная ошибка' };
		}
	}

	function resetAll() {
		removeKey(DB_KEY);
		const fresh = defaultDb();
		Object.assign(db, fresh);
		persist();
	}

	/* ------------------------------------------------------------
	   Производные значения (геттеры читают реактивные данные —
	   компонент перерисуется сам)
	   ------------------------------------------------------------ */
	return {
		db,
		persist,
		// настройки
		get settings() {
			return db.settings;
		},
		get modules() {
			return db.settings.modules;
		},
		patchSettings,
		toggleModule,
		// сон
		get activeSleep() {
			return open('sleep');
		},
		sleepStart,
		sleepStop,
		// кормление
		breastActive: (side) => open('feedings', (f) => f.mode === 'breast' && f.side === side),
		breastToggle,
		addBottle,
		// подгузник / симптомы
		addDiaper,
		addSymptom,
		// лекарства
		meds: (owner) => db[medCollection(owner)],
		addMed,
		removeMed,
		takeMed,
		medLogsToday,
		// купание
		get activeBath() {
			return open('baths');
		},
		bathStart,
		bathStop,
		// мама
		addMeal,
		setMealReaction,
		removeMeal,
		waterAdd,
		get waterToday() {
			return db.water[todayStr()] || 0;
		},
		addNote,
		updateNote,
		removeNote,
		// напоминания
		addReminder,
		setReminderDone,
		markReminderNotified,
		removeReminder,
		get pendingReminders() {
			const t = Date.now();
			return db.reminders.filter((r) => !r.done && new Date(r.time).getTime() <= t);
		},
		// бэкап
		exportBackup,
		importBackup,
		resetAll,
		// утилиты
		get collections() {
			return COLL;
		}
	};
}
