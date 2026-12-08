/**
 * DbModule — контракт хранилища: справочники, дефолтная база, санитайзер записей,
 * валидатор/мигратор и чистые селекторы поверх базы.
 *
 * Каждая запись имеет id и updatedAt (ISO) — задел под будущую синхронизацию.
 */

import { uid } from '../Id/id.js';
import { addDays, dateToStr, validDate } from '../Date/date.js';

export const DB_KEY = 'baby_tracker_db_v1';
export const DB_VERSION = 1;

/** Коллекции событий базы */
export const COLL = {
	sleep: 'sleep',
	feeding: 'feedings',
	diaper: 'diapers',
	meal: 'meals',
	symptom: 'symptoms',
	medChild: 'medsChild',
	medMom: 'medsMom',
	medLog: 'medLogs',
	bath: 'baths',
	note: 'notes',
	reminder: 'reminders'
};

/** Справочники (ключ → подпись, цвет, иконка) */
export const DIAPER = {
	pee: { label: 'Мокрый', color: 'info' },
	poo: { label: 'Грязный', color: 'lav' },
	mixed: { label: 'Смешанный', color: 'mint' }
};

export const CONSISTENCY = {
	normal: { label: 'Норма', color: 'mint' },
	green: { label: 'Зелёный', color: 'accent' },
	liquid: { label: 'Жидкий', color: 'info' }
};

export const MEAL = {
	breakfast: { label: 'Завтрак' },
	lunch: { label: 'Обед' },
	dinner: { label: 'Ужин' },
	snack: { label: 'Перекус' }
};

export const REACTION = {
	none: { label: 'Без реакции', color: 'dim' },
	rash: { label: 'Сыпь', color: 'danger' },
	colic: { label: 'Колики', color: 'info' },
	stool: { label: 'Изменился стул', color: 'lav' },
	calm: { label: 'Спокойно', color: 'accent' }
};

export const SYMPTOM = {
	colic: { label: 'Колики / Газы', color: 'info' },
	cry: { label: 'Плач / Капризы', color: 'lav' },
	rash: { label: 'Сыпь / Кожа', color: 'danger' },
	spit: { label: 'Срыгивание', color: 'mint' }
};

export const NOISE_KINDS = {
	white: { label: 'Белый шум' },
	pink: { label: 'Розовый шум (дождь)' },
	brown: { label: 'Коричневый шум (глубокий гул)' }
};

export const MODULES = {
	noise: { label: 'Белый шум (в шапке)', group: 'child' },
	bell: { label: 'Напоминания (колокольчик)', group: 'child' },
	bath: { label: 'Купание ребенка', group: 'child' },
	medschild: { label: 'Лекарства ребенка', group: 'child' },
	medsmom: { label: 'Лекарства мамы', group: 'mom' },
	water: { label: 'Трекер воды для мамы', group: 'mom' },
	notes: { label: 'Заметки мамы', group: 'mom' }
};

/** Пустая база со значениями по умолчанию */
export function defaultDb() {
	return {
		version: DB_VERSION,
		settings: {
			babyName: 'Малыш',
			birthDate: dateToStr(addDays(new Date(), -14)),
			theme: 'dark',
			waterGoal: 8,
			waterRemind: false,
			waterRemindAt: null,
			waterLastAt: null,
			modules: { noise: true, water: true, bell: true, bath: true, medschild: true, medsmom: true, notes: true }
		},
		water: {},
		sleep: [],
		feedings: [],
		diapers: [],
		meals: [],
		symptoms: [],
		medsChild: [],
		medsMom: [],
		medLogs: [],
		baths: [],
		notes: [],
		reminders: []
	};
}

/** Санитайзер одной записи. Возвращает null, если запись невалидна. */
export function cleanEvent(x, kind, now = new Date().toISOString()) {
	if (!x || typeof x !== 'object') return null;
	const e = {
		id: typeof x.id === 'string' && x.id ? x.id : uid(),
		updatedAt: validDate(x.updatedAt) ? new Date(x.updatedAt).toISOString() : now
	};

	switch (kind) {
		case 'sleep':
		case 'baths': {
			if (!validDate(x.start)) return null;
			e.start = new Date(x.start).toISOString();
			e.end = validDate(x.end) ? new Date(x.end).toISOString() : null;
			return e;
		}
		case 'feedings': {
			if (!validDate(x.start)) return null;
			e.mode = x.mode === 'bottle' ? 'bottle' : 'breast';
			e.start = new Date(x.start).toISOString();
			e.end = validDate(x.end) ? new Date(x.end).toISOString() : null;
			e.side = x.side === 'left' || x.side === 'right' ? x.side : null;
			const v = Number(x.volume);
			e.volume = e.mode === 'bottle' && Number.isFinite(v) && v > 0 ? Math.min(Math.round(v), 2000) : null;
			e.content = x.content === 'formula' ? 'formula' : 'milk';
			return e;
		}
		case 'diapers': {
			if (!validDate(x.time)) return null;
			e.type = DIAPER[x.type] ? x.type : 'pee';
			e.consistency = CONSISTENCY[x.consistency] ? x.consistency : null;
			e.time = new Date(x.time).toISOString();
			return e;
		}
		case 'meals': {
			if (!validDate(x.time)) return null;
			e.mealType = MEAL[x.mealType] ? x.mealType : 'snack';
			e.products = typeof x.products === 'string' ? x.products.slice(0, 500) : '';
			e.isNew = !!x.isNew;
			e.reaction = REACTION[x.reaction] ? x.reaction : null;
			e.time = new Date(x.time).toISOString();
			return e;
		}
		case 'symptoms': {
			if (!validDate(x.time)) return null;
			e.type = SYMPTOM[x.type] ? x.type : 'colic';
			e.time = new Date(x.time).toISOString();
			return e;
		}
		case 'medsChild':
		case 'medsMom': {
			e.name = typeof x.name === 'string' && x.name.trim() ? x.name.trim().slice(0, 80) : '';
			if (!e.name) return null;
			e.dose = typeof x.dose === 'string' ? x.dose.trim().slice(0, 80) : '';
			e.schedule = typeof x.schedule === 'string' ? x.schedule.trim().slice(0, 80) : '';
			e.reminderId = typeof x.reminderId === 'string' && x.reminderId ? x.reminderId : null;
			return e;
		}
		case 'medLogs': {
			if (!validDate(x.time)) return null;
			if (typeof x.medId !== 'string' || !x.medId) return null;
			e.medId = x.medId;
			e.owner = x.owner === 'mom' ? 'mom' : 'child';
			e.time = new Date(x.time).toISOString();
			return e;
		}
		case 'reminders': {
			if (!validDate(x.time)) return null;
			e.title = typeof x.title === 'string' && x.title.trim() ? x.title.trim().slice(0, 100) : 'Напоминание';
			e.time = new Date(x.time).toISOString();
			e.repeat = x.repeat === 'daily' ? 'daily' : 'once';
			e.done = !!x.done;
			e.doneAt = validDate(x.doneAt) ? new Date(x.doneAt).toISOString() : null;
			e.lastNotifiedAt = validDate(x.lastNotifiedAt) ? new Date(x.lastNotifiedAt).toISOString() : null;
			e.createdAt = validDate(x.createdAt) ? new Date(x.createdAt).toISOString() : now;
			return e;
		}
		case 'notes': {
			if (!validDate(x.time)) return null;
			e.text = typeof x.text === 'string' ? x.text.slice(0, 2000) : '';
			if (!e.text.trim()) return null;
			e.time = new Date(x.time).toISOString();
			return e;
		}
		default:
			return null;
	}
}

/** Приводит любую входную структуру (localStorage/бэкап) к валидной базе */
export function migrate(raw) {
	const src = raw && typeof raw === 'object' ? raw : {};
	const db = defaultDb();
	const now = new Date().toISOString();

	const s = src.settings && typeof src.settings === 'object' ? src.settings : {};
	const d = defaultDb().settings;

	db.settings.babyName =
		typeof s.babyName === 'string' && s.babyName.trim() ? s.babyName.trim().slice(0, 40) : d.babyName;
	db.settings.birthDate = validDate(s.birthDate) ? dateToStr(new Date(s.birthDate)) : d.birthDate;
	db.settings.theme = s.theme === 'light' ? 'light' : 'dark';
	db.settings.waterGoal = [6, 8, 10].includes(Number(s.waterGoal)) ? Number(s.waterGoal) : d.waterGoal;
	db.settings.waterRemind = !!s.waterRemind;
	db.settings.waterRemindAt = validDate(s.waterRemindAt) ? new Date(s.waterRemindAt).toISOString() : null;
	db.settings.waterLastAt = validDate(s.waterLastAt) ? new Date(s.waterLastAt).toISOString() : null;
	db.settings.modules = { ...d.modules, ...(s.modules && typeof s.modules === 'object' ? s.modules : {}) };

	if (src.water && typeof src.water === 'object') {
		for (const [day, val] of Object.entries(src.water)) {
			const n = Number(val);
			if (/^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(n) && n >= 0) db.water[day] = Math.min(Math.round(n), 40);
		}
	}

	for (const kind of Object.values(COLL)) {
		const list = Array.isArray(src[kind]) ? src[kind] : [];
		db[kind] = list.map((x) => cleanEvent(x, kind, now)).filter(Boolean);
	}

	return db;
}
