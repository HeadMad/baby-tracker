/**
 * ModulesModule — реестр подключаемых модулей приложения.
 *
 * Модуль — единица сборки: строка в настройках со свитчером, порядком и настройками.
 * Из этого реестра строятся:
 *   • списки блоков на экране настроек;
 *   • порядок и состав карточек на экранах детей и родителей;
 *   • попап «три точки» в шапке — блок header;
 *   • форма настроек модуля (одна на спойлер в списке и модалку с карточки).
 *
 * Блоки: header — общие модули, которые открываются из шапки; child и parent —
 * карточки на страницах; stats — сводки. Колокольчик уведомлений модулем не является:
 * он есть всегда, потому что это не настройка, а часть шапки.
 *
 * Производные модули: `reminder` — универсальный тип. Из него настройками собираются
 * «Витамины», «Процедуры», «Приём врача»: один тип с разными title/icon/mode, а не
 * три разных ради одной карточки.
 */

/* ─────────────────────── Блоки страницы настроек ─────────────────────── */

export const BLOCKS = {
	header: {
		key: 'header',
		label: 'Общие',
		icon: 'moreVertical',
		hint: 'Кнопки в шапке: меню из трёх точек справа от колокольчика'
	},
	child: { key: 'child', label: 'Дети', icon: 'baby', hint: 'Карточки на экране детей' },
	parent: { key: 'parent', label: 'Родители', icon: 'mom', hint: 'Карточки на экране родителей' },
	stats: { key: 'stats', label: 'Статистика', icon: 'chart', hint: 'Сводки в дневнике' }
};

/** Порядок блоков на экране настроек */
export const BLOCK_ORDER = ['header', 'child', 'parent', 'stats'];

/* ─────────────────────── Типы полей настроек ─────────────────────── */

const f = {
	text: (key, label, def, hint) => ({ key, label, type: 'text', default: def, hint }),
	number: (key, label, def, extra = {}) => ({ key, label, type: 'number', default: def, ...extra }),
	select: (key, label, def, options, hint) => ({ key, label, type: 'select', default: def, options, hint }),
	toggle: (key, label, def, hint) => ({ key, label, type: 'toggle', default: def, hint }),
	/** Сетка иконок: та же SVG-иконка, что и везде в интерфейсе, никаких эмодзи */
	icons: (key, label, def, options, hint) => ({ key, label, type: 'icons', default: def, options, hint })
};

/** Что можно поставить иконкой модулю. Значения — имена из js/Icons */
export const ICON_OPTIONS = [
	{ value: 'pill', label: 'Таблетка' },
	{ value: 'bell', label: 'Колокольчик' },
	{ value: 'clock', label: 'Часы' },
	{ value: 'calendar', label: 'Календарь' },
	{ value: 'note', label: 'Заметка' },
	{ value: 'book', label: 'Дневник' },
	{ value: 'food', label: 'Еда' },
	{ value: 'droplet', label: 'Вода' },
	{ value: 'bottle', label: 'Бутылочка' },
	{ value: 'bath', label: 'Купание' },
	{ value: 'baby', label: 'Ребёнок' },
	{ value: 'mom', label: 'Взрослый' },
	{ value: 'warn', label: 'Внимание' },
	{ value: 'shield', label: 'Защита' },
	{ value: 'moon', label: 'Сон' },
	{ value: 'noise', label: 'Шум' },
	{ value: 'chart', label: 'График' },
	{ value: 'sliders', label: 'Настройки (ползунки)' }
];

const OWNER_OPTIONS = [
	{ value: 'child', label: 'Ребёнок' },
	{ value: 'parent', label: 'Родитель' }
];

/* ─────────────────────── Реестр типов ─────────────────────── */

export const MODULE_TYPES = {
	/* ── Общие модули шапки ── */
	noise: {
		id: 'noise',
		block: 'header',
		label: 'Белый шум',
		title: 'Белый шум',
		icon: 'noise',
		view: 'noise',
		description: 'Пункт в меню шапки: открывает шторку с шумом, громкостью и запуском.',
		settings: []
	},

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
		settings: [
			f.toggle(
				'dual',
				'Кормить двумя одновременно',
				false,
				'Выключено: начало кормления одной грудью останавливает таймер второй. Включено: оба таймера идут независимо.'
			)
		]
	},
	diaper: {
		id: 'diaper',
		block: 'child',
		label: 'Подгузник',
		title: 'Подгузник',
		icon: 'diaper',
		description: 'Тип и консистентность, счётчик за сегодня.',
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

	restlessness: {
		id: 'restlessness',
		block: 'child',
		label: 'Беспокойство',
		title: 'Беспокойство',
		icon: 'warn',
		description: 'Эпизоды беспокойства с силой и заметкой — к ним в дневнике подтягиваются еда родителя и лекарства.',
		settings: [f.text('title', 'Заголовок карточки', 'Беспокойство')]
	},

	/* ── Родители ── */
	meals: {
		id: 'meals',
		block: 'parent',
		label: 'Питание',
		title: 'Питание',
		icon: 'food',
		description: 'Приёмы пищи родителя: что и во сколько. Реакции ребёнка живут в отдельном модуле беспокойства.',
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
	reminders: {
		id: 'reminders',
		block: '*',
		repeatable: true,
		label: 'Напоминания',
		title: 'Напоминания',
		icon: 'bell',
		description:
			'Типовой модуль: список напоминаний с датой, временем и повтором. Из него собираются «Витамины», «Процедуры», «Приём врача» — название и иконка задаются в настройках, у каждого экземпляра свой список.',
		settings: [
			f.text('title', 'Название модуля', 'Напоминания'),
			f.icons('icon', 'Иконка', 'bell', ICON_OPTIONS)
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

	/* ── Устаревший конструктор (v7): его заменил типовой модуль «Напоминания».
	      Оставлен, чтобы старые экземпляры в раскладке не потерялись при миграции. ── */
	reminder: {
		id: 'reminder',
		block: '*',
		generic: true,
		deprecated: true,
		label: 'Универсальный модуль',
		title: 'Мой модуль',
		icon: 'note',
		description:
			'Конструктор: из одного типа собираются витамины, процедуры, приём врача. Название, иконка и режим задаются в настройках.',
		settings: [
			f.text('title', 'Название модуля', 'Мой модуль'),
			f.icons('icon', 'Иконка', 'note', ICON_OPTIONS),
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
		description: 'Сон, кормления, подгузники, симптомы — одним блоком.',
		settings: [f.toggle('compact', 'Компактный вид строк', false)]
	},
	timeline: {
		id: 'timeline',
		block: 'stats',
		label: 'Лента событий',
		title: 'События',
		icon: 'clock',
		description: 'Все записи дня по времени, со связками «симптом ← еда».',
		settings: [f.toggle('compact', 'Компактный вид строк', false)]
	}
};

/* ─────────────────────── Помощники ─────────────────────── */

/** Тип модуля по id, либо null */
export function typeOf(type) {
	return MODULE_TYPES[type] || null;
}

/** Все типы блока, включая универсальный (block: '*') */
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

/** Подпись модуля: title из настроек перекрывает всё остальное */
export function labelOf(instance) {
	const meta = typeOf(instance.type);
	const s = instance.settings || {};
	return s.title || instance.title || meta?.label || instance.type;
}

/** Иконка модуля с учётом настроек */
export function iconOf(instance) {
	const meta = typeOf(instance.type);
	const s = instance.settings || {};
	return s.icon || instance.icon || meta?.icon || 'sliders';
}

/** Есть ли у модуля что настраивать — от этого зависит стрелка в списке */
export function hasSettings(instance) {
	const meta = typeOf(instance.type);
	return Array.isArray(meta?.settings) && meta.settings.length > 0;
}

/** Универсальный модуль (конструктор) */
export function isGeneric(instance) {
	return !!typeOf(instance.type)?.generic;
}

/** Что открывает модуль шапки: 'noise' — шторка шума, иначе null */
export function viewOf(instance) {
	return typeOf(instance.type)?.view || null;
}

/** Заголовок по умолчанию для нового модуля блока */
export function newModuleTitle(type, block) {
	const meta = typeOf(type);
	if (!meta) return 'Модуль';
	/* Типовой модуль собирается несколько раз, но своё имя у него есть:
	   «Мой модуль» вместо «Напоминания» выглядел бы как потеря модуля. */
	if (meta.repeatable) return meta.title || meta.label;
	if (meta.generic) return block === 'parent' ? 'Мой модуль' : 'Новый модуль';
	return meta.title || meta.label;
}
