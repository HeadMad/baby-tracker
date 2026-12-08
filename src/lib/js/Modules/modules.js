/**
 * ModulesModule — реестр подключаемых модулей приложения.
 *
 * Модуль — единица сборки: строка в настройках со свитчером, порядком и настройками.
 * Один модуль = одна карточка на странице. Из этого реестра строятся:
 *   • списки блоков на экране настроек;
 *   • порядок и состав карточек на экранах детей и родителей;
 *   • форма настроек модуля (и в аккордеоне, и в модалке с карточки).
 *
 * Производные модули: `reminder` — универсальный тип. Из него настройками
 * собираются «Таблетки ребёнка», «Таблетки родителя», «Процедуры» — это один
 * и тот же модуль с разными title/icon/mode, а не три разных.
 */

/* ─────────────────────── Блоки страницы настроек ─────────────────────── */

export const BLOCKS = {
	child: { key: 'child', label: 'Дети', icon: 'baby', hint: 'Карточки на экране детей' },
	parent: { key: 'parent', label: 'Родители', icon: 'mom', hint: 'Карточки на экране родителей' },
	stats: { key: 'stats', label: 'Статистика', icon: 'chart', hint: 'Сводки в дневнике' }
};

/** Порядок блоков на экране настроек */
export const BLOCK_ORDER = ['child', 'parent', 'stats'];

/* ─────────────────────── Типы полей настроек ─────────────────────── */

const f = {
	text: (key, label, def, hint) => ({ key, label, type: 'text', default: def, hint }),
	number: (key, label, def, extra = {}) => ({ key, label, type: 'number', default: def, ...extra }),
	select: (key, label, def, options, hint) => ({ key, label, type: 'select', default: def, options, hint }),
	toggle: (key, label, def, hint) => ({ key, label, type: 'toggle', default: def, hint })
};

const ICON_OPTIONS = [
	{ value: 'pill', label: 'Таблетка' },
	{ value: 'bell', label: 'Колокольчик' },
	{ value: 'droplet', label: 'Капля' },
	{ value: 'bath', label: 'Купание' },
	{ value: 'calendar', label: 'Календарь' },
	{ value: 'clock', label: 'Часы' },
	{ value: 'warn', label: 'Внимание' },
	{ value: 'shield', label: 'Защита' },
	{ value: 'food', label: 'Еда' },
	{ value: 'note', label: 'Заметка' }
];

const OWNER_OPTIONS = [
	{ value: 'child', label: 'Ребёнок' },
	{ value: 'parent', label: 'Родитель' }
];

/* ─────────────────────── Реестр типов ─────────────────────── */

export const MODULE_TYPES = {
	/* ── Дети ── */
	sleep: {
		id: 'sleep',
		block: 'child',
		label: 'Сон',
		title: 'Сон',
		icon: 'moon',
		description: 'Старт и стоп сна, живой таймер, длительность бодрствования.',
		settings: []
	},
	feed: {
		id: 'feed',
		block: 'child',
		label: 'Кормление',
		title: 'Кормление',
		icon: 'bottle',
		description: 'Грудь по сторонам и смесь с объёмом.',
		settings: []
	},
	diaper: {
		id: 'diaper',
		block: 'child',
		label: 'Подгузник',
		title: 'Подгузник',
		icon: 'diaper',
		description: 'Тип и консистенция, счётчик за сегодня.',
		settings: []
	},
	bath: {
		id: 'bath',
		block: 'child',
		label: 'Купание',
		title: 'Купание',
		icon: 'bath',
		description: 'Старт и стоп купания с таймером.',
		settings: [f.text('title', 'Заголовок карточки', 'Купание')]
	},
	meds: {
		id: 'meds',
		block: 'child',
		label: 'Лекарства',
		title: 'Лекарства',
		icon: 'pill',
		description: 'Аптечка со списком препаратов и отметкой приёма.',
		settings: [
			f.text('title', 'Заголовок карточки', 'Лекарства'),
			f.select('owner', 'Чья аптечка', 'child', OWNER_OPTIONS)
		]
	},
	symptoms: {
		id: 'symptoms',
		block: 'child',
		label: 'Симптомы',
		title: 'Симптомы',
		icon: 'warn',
		description: 'Колики, плач, сыпь, срыгивание — отметка одним касанием.',
		settings: []
	},

	/* ── Родители ── */
	meals: {
		id: 'meals',
		block: 'parent',
		label: 'Питание',
		title: 'Питание',
		icon: 'food',
		description: 'Приёмы пищи с продуктами и реакцией ребёнка.',
		settings: [f.text('title', 'Заголовок карточки', 'Питание')]
	},
	water: {
		id: 'water',
		block: 'parent',
		label: 'Вода',
		title: 'Вода',
		icon: 'droplet',
		description: 'Быстрое добавление объёма и прогресс к цели.',
		settings: [
			f.text('title', 'Заголовок карточки', 'Вода'),
			f.number('goal', 'Цель, стаканов в день', 8, { min: 1, max: 40 }),
			f.toggle('remind', 'Напоминать пить воду', false)
		]
	},
	notes: {
		id: 'notes',
		block: 'parent',
		label: 'Заметки',
		title: 'Заметки',
		icon: 'note',
		description: 'Свободный текст с редактированием и удалением.',
		settings: [f.text('title', 'Заголовок карточки', 'Заметки')]
	},

	/* ── Универсальный (производный) ── */
	reminder: {
		id: 'reminder',
		block: '*',
		generic: true,
		label: 'Универсальный модуль',
		title: 'Напоминание',
		icon: 'bell',
		description:
			'Конструктор: из одного типа собираются таблетки, процедуры, приём врача. Название, иконка и режим задаются в настройках.',
		settings: [
			f.text('title', 'Название модуля', 'Напоминание'),
			f.select('icon', 'Иконка', 'bell', ICON_OPTIONS),
			f.select('mode', 'Что ведёт', 'list', [
				{ value: 'list', label: 'Список отметок' },
				{ value: 'meds', label: 'Лекарства' },
				{ value: 'note', label: 'Заметки' }
			])
		]
	},

	/* ── Статистика (дневник) ── */
	summary: {
		id: 'summary',
		block: 'stats',
		label: 'Сводка за день',
		title: 'Сводка',
		icon: 'chart',
		description: 'Сон, кормления, подгузники, симптомы — числами.',
		settings: []
	},
	timeline: {
		id: 'timeline',
		block: 'stats',
		label: 'Лента событий',
		title: 'События',
		icon: 'clock',
		description: 'Все записи дня по времени, со связками «симптом ← еда».',
		settings: [f.toggle('compact', 'Компактный вид строк', false)]
	},

	/* ── Шапка (не карточки, а кнопки) ── */
	noise: {
		id: 'noise',
		block: 'child',
		slot: 'header',
		label: 'Белый шум в шапке',
		title: 'Белый шум',
		icon: 'noise',
		description: 'Кнопка шума в шапке экрана ребёнка.',
		settings: []
	},
	bell: {
		id: 'bell',
		block: 'child',
		slot: 'header',
		label: 'Напоминания в шапке',
		title: 'Напоминания',
		icon: 'bell',
		description: 'Колокольчик со счётчиком непоказанных напоминаний.',
		settings: []
	}
};

/* ─────────────────────── Помощники ─────────────────────── */

/** Тип модуля по id, либо null */
export function typeOf(type) {
	return MODULE_TYPES[type] || null;
}

/** Все типы блока, включая универсальный */
export function typesFor(block) {
	return Object.values(MODULE_TYPES).filter((m) => m.block === block || m.block === '*');
}

/** Значения настроек по умолчанию для типа */
export function defaultSettings(type) {
	const meta = typeOf(type);
	if (!meta) return {};
	const out = {};
	for (const field of meta.settings) out[field.key] = field.default;
	return out;
}

/** Подпись модуля с учётом настроек: title из settings перекрывает тип */
export function labelOf(instance) {
	const meta = typeOf(instance.type);
	const s = instance.settings || {};
	return s.title || instance.title || meta?.label || instance.type;
}

/** Иконка модуля с учётом настроек */
export function iconOf(instance) {
	const meta = typeOf(instance.type);
	const s = instance.settings || {};
	return s.icon || instance.icon || meta?.icon || 'settings';
}

/** Есть ли у модуля что настраивать */
export function hasSettings(instance) {
	const meta = typeOf(instance.type);
	return Array.isArray(meta?.settings) && meta.settings.length > 0;
}

/** Универсальный модуль: блок у него свой, тип — reminder */
export function isGeneric(instance) {
	return !!typeOf(instance.type)?.generic;
}

/** Заголовок по умолчанию для нового модуля блока */
export function newModuleTitle(type, block) {
	const meta = typeOf(type);
	if (type === 'reminder') return 'Новый модуль';
	if (type === 'meds') return block === 'parent' ? 'Лекарства родителя' : 'Лекарства';
	return meta?.title || type;
}
