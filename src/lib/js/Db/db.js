/**
 * DbModule — контракт хранилища v2.
 *
 * Что изменилось относительно v1:
 *   • несколько детей (children[]) вместо одного babyName;
 *   • родители как список (parents[]) вместо единственной «мамы»: папа, бабушка,
 *     дедушка — равноправные роли (v5 отменил это, см. ниже);
 *   • раскладка модулей (layout) с порядком, свитчерами и настройками;
 *   • авторизация (auth) как заготовка под синхронизацию.
 *
 * Ключ не менялся с переезда на IndexedDB — старая база поднимается через migrate().
 *
 * v5: взрослый в приложении один — это владелец устройства, а не список ролей.
 * Поэтому `parent` — объект, а не `parents[]`, и нет `activeParentId`: переключаться
 * не на кого. Детей по-прежнему несколько, и ведение каждого можно будет
 * поделить ссылкой или QR-кодом — это следующий шаг, текущий контракт его не блокирует.
 */

import { uid } from '../Id/id.js';
import { addDays, dateToStr, validDate } from '../Date/date.js';
import { MODULE_TYPES, defaultSettings } from '../Modules/modules.js';
import { isStoredImage } from '../Image/image.js';
import { normalizeSex } from '../Gender/gender.js';
import { TOOL_ORDER, normalizeToolsOff, normalizeToolsOrder } from '../Tools/tools.js';

export const DB_KEY = 'baby_tracker_db_v1';
/* v4: у напоминания появился moduleId — список живёт в модуле, а не на странице */
export const DB_VERSION = 5;

/** Коллекции событий базы */
export const COLL = {
	sleep: 'sleep',
	feeding: 'feedings',
	diaper: 'diapers',
	meal: 'meals',
	symptom: 'symptoms',
	medChild: 'medsChild',
	medParent: 'medsParent',
	medLog: 'medLogs',
	bath: 'baths',
	note: 'notes',
	reminder: 'reminders',
	generic: 'generic'
};

/** Справочники */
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

/**
 * Мета симптома по записи: известный тип из справочника или свой текст.
 * Записи с type: 'custom' хранят название в поле label — его и показываем.
 */
export function symptomMeta(s) {
	const custom = typeof s?.label === 'string' ? s.label.trim() : '';
	if (s?.type === 'custom' && custom) return { label: custom, color: 'danger' };
	return SYMPTOM[s?.type] || { label: custom || 'Симптом', color: 'danger' };
}

export const NOISE_KINDS = {
	white: { label: 'Белый шум' },
	pink: { label: 'Розовый шум (дождь)' },
	brown: { label: 'Коричневый шум (глубокий гул)' }
};

/**
 * Статус взрослого — свободный текст, а не перечисление: «Мама», «Папа»,
 * «Бабушка», «Няня», «Крёстная». Поле ввода в профиле, пустое значение
 * допустимо — тогда под именем в шапке ничего не подписывается.
 *
 * Раньше здесь был справочник ролей. Старые значения поднимаются миграцией
 * в человеческие подписи, чтобы не показывать 'mom' вместо «Мама».
 */
export const LEGACY_ROLES = {
	mom: 'Мама',
	dad: 'Папа',
	grandma: 'Бабушка',
	grandpa: 'Дедушка',
	nanny: 'Няня',
	other: 'Родственник'
};

/* ─────────────────────── Раскладка по умолчанию ─────────────────────── */

function instance(type, block, settings = {}) {
	return {
		id: uid(),
		block,
		enabled: true,
		type,
		settings: { ...defaultSettings(type), ...settings }
	};
}

/** Начальная раскладка: то, что раньше было захардкожено по страницам */
export function defaultLayout() {
	return {
		child: [
			instance('sleep', 'child'),
			instance('feed', 'child'),
			instance('diaper', 'child'),
			instance('bath', 'child'),
			instance('meds', 'child', { owner: 'child', title: 'Лекарства' }),
			instance('symptoms', 'child')
		],
		parent: [
			instance('meals', 'parent'),
			instance('water', 'parent'),
			instance('reminders', 'parent'),
			instance('meds', 'parent', { owner: 'parent', title: 'Лекарства' }),
			instance('notes', 'parent')
		],
		stats: [instance('summary', 'stats'), instance('timeline', 'stats')]
	};
}

/* ─────────────────────── Дети и родители ─────────────────────── */

/** Ребёнок по умолчанию: тот же «Малыш», что был в v1 */
export function defaultChild() {
	return {
		id: uid(),
		name: 'Малыш',
		birthDate: dateToStr(addDays(new Date(), -14)),
		/* '' — пол не указан: тексты берут нейтральную (мужскую) форму, см. js/Gender */
		sex: '',
		avatar: '',
		updatedAt: new Date().toISOString()
	};
}

/** Родитель по умолчанию: роль не навязываем, но поле есть */
export function defaultParent() {
	return {
		id: uid(),
		name: 'Родитель',
		status: '',
		avatar: '',
		updatedAt: new Date().toISOString()
	};
}

/** Пустая база */
export function defaultDb() {
	const child = defaultChild();
	return {
		version: DB_VERSION,
		children: [child],
		activeChildId: child.id,
		/* v5: владелец устройства один, поэтому объект, а не список профилей */
		parent: defaultParent(),
		auth: { status: 'guest', method: null, email: null, codeSentAt: null },
		settings: {
			theme: 'dark',
			waterGoal: 8,
			waterRemind: false,
			waterRemindAt: null,
			waterLastAt: null,
			/* Свои симптомы, сохранённые в общий список карточки «Симптомы» */
			customSymptoms: [],
			/* Писать ли запись в дневник при добавлении своего симптома: галочка в форме
			   пока неактивна, но выбор хранится здесь и переживает перезагрузку */
			symptomDiaryRecord: true,
			/* Когда последний раз чистили «Пропущенные» в колокольчике: события не позже этой
			   метки больше не считаются просроченными. Приём лекарства при этом не записывается —
			   очистка ничего не выдумывает, а только снимает напоминание с глаз */
			missedClearedAt: null,
			/* Инструменты шапки (белый шум, колокольчик): первый в списке стоит левее.
			   Порядок общий для всех страниц — шапка одна */
			toolsOrder: [...TOOL_ORDER],
			/* Выключенные инструменты шапки: ключи из TOOLS. Пусто — в шапке оба */
			toolsOff: [],
		},
		layout: defaultLayout(),
		water: {},
		sleep: [],
		feedings: [],
		diapers: [],
		meals: [],
		symptoms: [],
		medsChild: [],
		medsParent: [],
		medLogs: [],
		baths: [],
		notes: [],
		reminders: [],
		generic: []
	};
}

/* ─────────────────────── Санитайзер записи ─────────────────────── */

/** Санитайзер одной записи. Возвращает null, если запись невалидна. */
export function cleanEvent(x, kind, now = new Date().toISOString()) {
	const e = cleanEventBase(x, kind, now);
	if (!e) return null;
	/* Примечание к записи — общее поле для всех коллекций ленты дневника.
	   Добавляем после switch, чтобы не дублировать его в каждой ветке. */
	const note = typeof x.note === 'string' ? x.note.trim().slice(0, 1000) : '';
	if (note) e.note = note;
	/* Ручное исключение из отчёта педиатру: флаг живёт на самой записи */
	if (x.noReport === true) e.noReport = true;
	return e;
}

function cleanEventBase(x, kind, now) {
	if (!x || typeof x !== 'object') return null;
	const e = {
		id: typeof x.id === 'string' && x.id ? x.id : uid(),
		updatedAt: validDate(x.updatedAt) ? new Date(x.updatedAt).toISOString() : now
	};

	// событие ребёнка помнит, к кому относится
	const childId = typeof x.childId === 'string' && x.childId ? x.childId : null;
	const withChild = (obj) => {
		obj.childId = childId;
		return obj;
	};

	switch (kind) {
		case 'sleep':
		case 'baths': {
			if (!validDate(x.start)) return null;
			e.start = new Date(x.start).toISOString();
			e.end = validDate(x.end) ? new Date(x.end).toISOString() : null;
			return withChild(e);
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
			/* Суммарное время пауз: короткий перерыв не создаёт новую запись, но и в
			   длительность кормления попадать не должен */
			const paused = Number(x.pausedMs);
			e.pausedMs = Number.isFinite(paused) && paused > 0 ? Math.min(Math.round(paused), 86400000) : 0;
			return withChild(e);
		}
		case 'diapers': {
			if (!validDate(x.time)) return null;
			e.type = DIAPER[x.type] ? x.type : 'pee';
			e.consistency = CONSISTENCY[x.consistency] ? x.consistency : null;
			e.time = new Date(x.time).toISOString();
			return withChild(e);
		}
		case 'meals': {
			if (!validDate(x.time)) return null;
			e.mealType = MEAL[x.mealType] ? x.mealType : 'snack';
			e.products = typeof x.products === 'string' ? x.products.slice(0, 500) : '';
			e.isNew = !!x.isNew;
			/* Своя реакция: ключ 'custom' + подпись. Без подписи запись бессмысленна */
			const customReaction = typeof x.reactionLabel === 'string' ? x.reactionLabel.trim().slice(0, 40) : '';
			if (x.reaction === 'custom' && customReaction) {
				e.reaction = 'custom';
				e.reactionLabel = customReaction;
			} else {
				e.reaction = REACTION[x.reaction] ? x.reaction : null;
				delete e.reactionLabel;
			}
			e.time = new Date(x.time).toISOString();
			return e;
		}
		case 'symptoms': {
			if (!validDate(x.time)) return null;
			if (x.type === 'custom') {
				// свой симптом: без названия запись бессмысленна
				const label = typeof x.label === 'string' ? x.label.trim().slice(0, 40) : '';
				if (!label) return null;
				e.type = 'custom';
				e.label = label;
			} else {
				e.type = SYMPTOM[x.type] ? x.type : 'colic';
			}
			e.time = new Date(x.time).toISOString();
			return withChild(e);
		}
		case 'medsChild':
		case 'medsParent': {
			e.name = typeof x.name === 'string' && x.name.trim() ? x.name.trim().slice(0, 80) : '';
			if (!e.name) return null;
			e.dose = typeof x.dose === 'string' ? x.dose.trim().slice(0, 80) : '';
			e.schedule = typeof x.schedule === 'string' ? x.schedule.trim().slice(0, 80) : '';
			/* Время необязательно: препараты, добавленные до v5, живут без расписания */
			e.time = validDate(x.time) ? new Date(x.time).toISOString() : '';
			e.repeat = x.repeat === 'daily' ? 'daily' : 'once';
			e.reminderId = typeof x.reminderId === 'string' && x.reminderId ? x.reminderId : null;
			return withChild(e);
		}
		case 'medLogs': {
			if (!validDate(x.time)) return null;
			if (typeof x.medId !== 'string' || !x.medId) return null;
			e.medId = x.medId;
			e.owner = x.owner === 'parent' || x.owner === 'mom' ? 'parent' : 'child';
			/* Копия названия и дозы на момент приёма: препарат могут удалить из аптечки,
			   а запись в дневнике и отчёте должна остаться понятной */
			e.label = typeof x.label === 'string' ? x.label.trim().slice(0, 80) : '';
			e.dose = typeof x.dose === 'string' ? x.dose.trim().slice(0, 80) : '';
			e.time = new Date(x.time).toISOString();
			return e;
		}
		case 'reminders': {
			if (!validDate(x.time)) return null;
			/* moduleId — напоминание принадлежит конкретному модулю-списку.
			   null у записей, созданных до v4: их забирает первый модуль напоминаний. */
			e.moduleId = typeof x.moduleId === 'string' && x.moduleId ? x.moduleId : null;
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
		case 'generic': {
			if (typeof x.moduleId !== 'string' || !x.moduleId) return null;
			e.moduleId = x.moduleId;
			e.title = typeof x.title === 'string' && x.title.trim() ? x.title.trim().slice(0, 120) : 'Запись';
			e.time = validDate(x.time) ? new Date(x.time).toISOString() : now;
			e.done = !!x.done;
			e.doneAt = validDate(x.doneAt) ? new Date(x.doneAt).toISOString() : null;
			return e;
		}
		default:
			return null;
	}
}

/* ─────────────────────── Миграция ─────────────────────── */

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function cleanChild(x, fallbackId) {
	if (!x || typeof x !== 'object') return null;
	const name = str(x.name, 40);
	if (!name) return null;
	return {
		id: typeof x.id === 'string' && x.id ? x.id : fallbackId,
		name,
		birthDate: validDate(x.birthDate) ? dateToStr(new Date(x.birthDate)) : null,
		/* 'm' | 'f' | '': старые профили приходят без поля и остаются «не указан» */
		sex: normalizeSex(x.sex),
		avatar: isStoredImage(x.avatar) ? x.avatar : '',
		updatedAt: validDate(x.updatedAt) ? new Date(x.updatedAt).toISOString() : new Date().toISOString()
	};
}

/**
 * Статус взрослого: свободный текст до 24 символов, может быть пустым.
 * Старые роли ('mom', 'dad') поднимаем в подписи — иначе в шапке висело бы «mom».
 */
function parentStatus(x) {
	const direct = str(x.status, 24);
	if (direct) return direct;
	const legacy = str(x.role, 24);
	if (!legacy) return '';
	return LEGACY_ROLES[legacy] || legacy;
}

function cleanParent(x, fallbackId) {
	if (!x || typeof x !== 'object') return null;
	const name = str(x.name, 40);
	if (!name) return null;
	return {
		id: typeof x.id === 'string' && x.id ? x.id : fallbackId,
		name,
		status: parentStatus(x),
		avatar: isStoredImage(x.avatar) ? x.avatar : '',
		updatedAt: validDate(x.updatedAt) ? new Date(x.updatedAt).toISOString() : new Date().toISOString()
	};
}

function cleanInstance(x, block) {
	if (!x || typeof x !== 'object') return null;
	const meta = MODULE_TYPES[x.type];
	if (!meta) return null; // сюда же попадает старый тип bell — он больше не модуль
	return {
		id: typeof x.id === 'string' && x.id ? x.id : uid(),
		type: x.type,
		block,
		enabled: x.enabled !== false,
		settings: { ...defaultSettings(x.type), ...(x.settings && typeof x.settings === 'object' ? x.settings : {}) }
	};
}

/** Приводит любую входную структуру (IndexedDB/бэкап) к валидной базе */
export function migrate(raw) {
	const src = raw && typeof raw === 'object' ? raw : {};
	const db = defaultDb();
	const now = new Date().toISOString();
	const s = src.settings && typeof src.settings === 'object' ? src.settings : {};

	/* --- дети: из v1 приходил один ребёнок в settings --- */
	const rawChildren = Array.isArray(src.children) ? src.children : [];
	const children = rawChildren.map((c) => cleanChild(c)).filter(Boolean);

	if (!children.length) {
		// v1: babyName + birthDate
		const legacy = cleanChild(
			{ name: str(s.babyName, 40) || 'Малыш', birthDate: s.birthDate, avatar: '👶' },
			db.children[0].id
		);
		children.push(legacy || db.children[0]);
	}
	db.children = children;
	db.activeChildId =
		typeof src.activeChildId === 'string' && children.some((c) => c.id === src.activeChildId)
			? src.activeChildId
			: children[0].id;

	/* --- родитель: один на приложение ---
	   v5: parents[] свернулся в parent. Старая база и бэкап приходят со списком —
	   берём первого, остальных отбрасываем: второго взрослого в приложении больше нет. */
	const rawParents = Array.isArray(src.parents) ? src.parents : [];
	const rawParent = src.parent && typeof src.parent === 'object' ? src.parent : rawParents[0];
	db.parent = cleanParent(rawParent, db.parent.id) || db.parent;

	/* --- авторизация --- */
	const a = src.auth && typeof src.auth === 'object' ? src.auth : {};
	db.auth = {
		status: a.status === 'signed' ? 'signed' : 'guest',
		method: a.method === 'code' || a.method === 'email' ? a.method : null,
		email: str(a.email, 120) || null,
		codeSentAt: validDate(a.codeSentAt) ? new Date(a.codeSentAt).toISOString() : null
	};

	/* --- настройки --- */
	db.settings.theme = ['dark', 'light', 'system'].includes(s.theme) ? s.theme : 'dark';
	const goal = Number(s.waterGoal);
	db.settings.waterGoal = Number.isFinite(goal) && goal >= 1 && goal <= 40 ? Math.round(goal) : 8;
	db.settings.waterRemind = !!s.waterRemind;
	db.settings.waterRemindAt = validDate(s.waterRemindAt) ? s.waterRemindAt : null;
	db.settings.waterLastAt = validDate(s.waterLastAt) ? s.waterLastAt : null;
	/* Свой список симптомов: строки до 40 символов (как label у записи), без дублей и пустых */
	const own = Array.isArray(s.customSymptoms) ? s.customSymptoms : [];
	db.settings.customSymptoms = [
		...new Set(
			own
				.filter((v) => typeof v === 'string')
				.map((v) => v.trim().slice(0, 40))
				.filter(Boolean)
		)
	].slice(0, 30);
	/* Флаг записи в дневник: всё, кроме явного false, считаем включённым */
	db.settings.symptomDiaryRecord = s.symptomDiaryRecord !== false;
	db.settings.missedClearedAt = validDate(s.missedClearedAt)
		? new Date(s.missedClearedAt).toISOString()
		: null;
	/* Инструменты шапки: старая база или битый список приводятся к валидному:
	   только известные ключи, без дублей, недостающие — в конце */
	db.settings.toolsOrder = normalizeToolsOrder(s.toolsOrder);
	db.settings.toolsOff = normalizeToolsOff(s.toolsOff);

	/* --- раскладка: из v2 как есть, из v1 — дефолт с учётом старых флагов --- */
	const def = defaultLayout();
	const srcLayout = src.layout && typeof src.layout === 'object' ? src.layout : null;
	if (srcLayout) {
		for (const block of ['child', 'parent', 'stats']) {
			const list = Array.isArray(srcLayout[block]) ? srcLayout[block] : [];
			const cleaned = list.map((x) => cleanInstance(x, block)).filter(Boolean);
			db.layout[block] = cleaned.length ? cleaned : def[block];
		}

		/* v9: белый шум больше не модуль — он инструмент шапки. Старые базы хранят его инстанс
		   в layout.parent и блок layout.header, но cleanInstance выбрасывает неизвестные типы,
		   поэтому отдельная миграция не нужна: запись просто не переживает загрузку. */
	} else {
		// v1: settings.modules { noise, bell, bath, medschild, medsmom, water, notes }
		const legacy = s.modules && typeof s.modules === 'object' ? s.modules : null;
		if (legacy) {
			const map = {
				bell: 'bell',
				bath: 'bath',
				medschild: 'meds',
				water: 'water',
				notes: 'notes'
			};
			for (const inst of db.layout.child) {
				if (instance_in(legacy, inst, map)) inst.enabled = !!legacy[map[inst.type]];
			}
			for (const inst of db.layout.parent) {
				if (instance_in(legacy, inst, map)) inst.enabled = !!legacy[map[inst.type]];
			}
		}
	}

	/* v6: модуль «Беспокойство» убран — его роль выполняют «Симптомы».
	   Чистить сохранённые раскладки вручную не нужно: cleanInstance выбрасывает неизвестные типы. */

	/* --- вода --- */
	if (src.water && typeof src.water === 'object') {
		for (const [day, n] of Object.entries(src.water)) {
			if (/^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(n) && n >= 0) db.water[day] = Math.min(Math.round(n), 40);
		}
	}

	/* --- коллекции событий --- */
	// в v1 аптечка родителя называлась medsMom
	const srcFor = (kind) => {
		if (Array.isArray(src[kind])) return src[kind];
		if (kind === 'medsParent' && Array.isArray(src.medsMom)) return src.medsMom;
		return [];
	};

	for (const kind of Object.values(COLL)) {
		db[kind] = srcFor(kind)
			.map((x) => cleanEvent(x, kind, now))
			.filter(Boolean);
	}

	// старые записи без childId привязываем к активному ребёнку — иначе выпадут из лент
	for (const kind of ['sleep', 'feedings', 'diapers', 'baths', 'symptoms', 'medsChild', 'medsParent']) {
		for (const e of db[kind]) if (!e.childId) e.childId = db.activeChildId;
	}

	/* v7: в записях о приёме не было названия препарата — дописываем его из аптечки, пока
	   препарат ещё существует. Дальше имя живёт в самой записи и переживёт удаление */
	const medById = new Map();
	for (const list of [db.medsChild, db.medsParent]) for (const m of list) medById.set(m.id, m);
	for (const l of db.medLogs) {
		const med = medById.get(l.medId);
		if (!med) continue;
		if (!l.label) l.label = med.name || '';
		if (!l.dose) l.dose = med.dose || '';
	}

	return db;
}

/** Вспомогательное: есть ли тип модуля в легаси-флагах */
function instance_in(legacy, inst, map) {
	return map[inst.type] !== undefined && legacy[map[inst.type]] !== undefined;
}
