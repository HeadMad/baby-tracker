/**
 * TrackerState — единственный источник правды приложения.
 *
 * Владеет базой (IndexedDB, ключ baby_tracker_db_v1), мутациями событий
 * и производными значениями. Каждая мутация заканчивается одним persist() —
 * запись в хранилище ровно один раз, без вотчеров и скрытых сайд-эффектов.
 *
 * v2: несколько детей, список родителей вместо единственной «мамы»,
 * раскладка модулей с порядком и настройками, заготовка авторизации.
 * При старте база прогоняется через migrate, поэтому старая v1 не ломается.
 */

import {
	COLL,
	DB_KEY,
	defaultDb,
	defaultLayout,
	migrate
} from '$lib/js/Db/index.js';
import { defaultSettings, MODULE_TYPES } from '$lib/js/Modules/index.js';
import { readJson, removeKey, writeJson } from '$lib/js/Storage/index.js';
import { uid } from '$lib/js/Id/index.js';
import { dateToStr, repeatNext, todayStr, validDate } from '$lib/js/Date/index.js';
import { normalizeToolsOff, normalizeToolsOrder } from '$lib/js/Tools/index.js';
import { normalizeSex } from '$lib/js/Gender/index.js';

const nowIso = () => new Date().toISOString();

export default function createTrackerState() {
	const db = $state(defaultDb());

	/** База уже поднята из IndexedDB — повторный hydrate ничего не делает */
	let loaded = false;

	/** Единственная точка записи в IndexedDB */
	function persist() {
		writeJson(DB_KEY, $state.snapshot(db));
	}

	/**
	 * Поднять базу из IndexedDB.
	 *
	 * Вызывается из корневого layout сразу после `hydrateStorage()`, то есть до первой отрисовки:
	 * когда страницы читают состояние, в нём уже лежат реальные данные, а не дефолт.
	 * Схему приводит `migrate` — так же, как раньше при чтении из localStorage.
	 */
	function hydrate() {
		if (loaded) return;
		loaded = true;
		const raw = readJson(DB_KEY);
		if (!raw) return;
		Object.assign(db, migrate(raw));
		persist();
	}

	/** Найти незакрытую запись коллекции активного ребёнка */
	function open(collection, filter = () => true) {
		const cid = db.activeChildId;
		return db[collection].find((e) => !e.end && filter(e) && (e.childId === cid || !e.childId)) || null;
	}

	function touch(record) {
		record.updatedAt = nowIso();
		return record;
	}

	/* ══════════════════════════════════════════════════════════
	   Дети
	   ══════════════════════════════════════════════════════════ */

	const children = $derived(db.children);
	const activeChild = $derived(db.children.find((c) => c.id === db.activeChildId) || db.children[0] || null);

	function setActiveChild(id) {
		if (!db.children.some((c) => c.id === id)) return;
		db.activeChildId = id;
		persist();
	}

	/** Добавить ребёнка. Возвращает id новой записи. */
	function addChild({ name = 'Малыш', birthDate = null, sex = '', avatar = '' } = {}) {
		const id = uid();
		db.children.push({
			id,
			name: String(name || 'Малыш').trim().slice(0, 40) || 'Малыш',
			birthDate: birthDate || null,
			// 'm' | 'f' | '' — от пола зависят окончания в текстах («Проснулся» / «Проснулась»)
			sex: normalizeSex(sex),
			// аватарка — ссылка на картинку (blob пока), пустая строка = иконка по умолчанию
			avatar: typeof avatar === 'string' ? avatar : '',
			updatedAt: nowIso()
		});
		persist();
		return id;
	}

	function updateChild(id, patch = {}) {
		const child = db.children.find((c) => c.id === id);
		if (!child) return;
		if (typeof patch.name === 'string') child.name = patch.name.trim().slice(0, 40) || child.name;
		if ('birthDate' in patch) child.birthDate = patch.birthDate || null;
		if ('sex' in patch) child.sex = normalizeSex(patch.sex);
		if (typeof patch.avatar === 'string') child.avatar = patch.avatar;
		touch(child);
		persist();
	}

	/** Удалить ребёнка вместе с его событиями. Последнего удалять нельзя. */
	function removeChild(id) {
		if (db.children.length <= 1) return false;
		const idx = db.children.findIndex((c) => c.id === id);
		if (idx === -1) return false;
		db.children.splice(idx, 1);

		// чистим события удалённого ребёнка — иначе они всплывут в чужих лентах
		for (const kind of ['sleep', 'feedings', 'diapers', 'baths', 'symptoms', 'medsChild', 'medsParent']) {
			db[kind] = db[kind].filter((e) => e.childId !== id);
		}

		if (db.activeChildId === id) db.activeChildId = db.children[0].id;
		persist();
		return true;
	}

	/* ══════════════════════════════════════════════════════════
	   Родители (без «мамы по умолчанию»)
	   ══════════════════════════════════════════════════════════ */

	const parents = $derived(db.parents);
	const activeParent = $derived(db.parents.find((p) => p.id === db.activeParentId) || db.parents[0] || null);

	function setActiveParent(id) {
		if (!db.parents.some((p) => p.id === id)) return;
		db.activeParentId = id;
		persist();
	}

	function addParent({ name = 'Родитель', status = '', avatar = '' } = {}) {
		const id = uid();
		db.parents.push({
			id,
			name: String(name || 'Родитель').trim().slice(0, 40) || 'Родитель',
			// статус — свободный текст: «Мама», «Бабушка», «Няня»; пусто — не подписываем
			status: String(status || '').trim().slice(0, 24),
			avatar: typeof avatar === 'string' ? avatar : '',
			updatedAt: nowIso()
		});
		persist();
		return id;
	}

	function updateParent(id, patch = {}) {
		const parent = db.parents.find((p) => p.id === id);
		if (!parent) return;
		if (typeof patch.name === 'string') parent.name = patch.name.trim().slice(0, 40) || parent.name;
		if (typeof patch.status === 'string') parent.status = patch.status.trim().slice(0, 24);
		if (typeof patch.avatar === 'string') parent.avatar = patch.avatar;
		touch(parent);
		persist();
	}

	function removeParent(id) {
		if (db.parents.length <= 1) return false;
		const idx = db.parents.findIndex((p) => p.id === id);
		if (idx === -1) return false;
		db.parents.splice(idx, 1);
		if (db.activeParentId === id) db.activeParentId = db.parents[0].id;
		persist();
		return true;
	}

	/* ══════════════════════════════════════════════════════════
	   Авторизация (заготовка под синхронизацию)
	   ══════════════════════════════════════════════════════════ */

	const auth = $derived(db.auth);

	/** Запросить код на почту. Пока локальная заглушка — сети нет. */
	function requestCode(email) {
		const clean = String(email || '').trim().slice(0, 120);
		if (!clean.includes('@')) return { ok: false, error: 'Похоже, это не почта' };
		db.auth.method = 'code';
		db.auth.email = clean;
		db.auth.codeSentAt = nowIso();
		persist();
		return { ok: true };
	}

	/** Вход. Принимает любой код из 4–6 цифр — проверка появится с Supabase. */
	function signIn({ method = 'code', email = null, code = null } = {}) {
		if (method === 'code') {
			if (!/^\d{4,6}$/.test(String(code || ''))) return { ok: false, error: 'Код — 4–6 цифр' };
			if (!db.auth.email) return { ok: false, error: 'Сначала запросите код на почту' };
		} else {
			const clean = String(email || '').trim();
			if (!clean.includes('@')) return { ok: false, error: 'Похоже, это не почта' };
			db.auth.email = clean.slice(0, 120);
		}
		db.auth.status = 'signed';
		db.auth.method = method;
		persist();
		return { ok: true };
	}

	function signOut() {
		db.auth.status = 'guest';
		db.auth.method = null;
		persist();
	}

	/* ══════════════════════════════════════════════════════════
	   Раскладка модулей
	   ══════════════════════════════════════════════════════════ */

	const layout = $derived(db.layout);

	/** Модули блока, которые рендерятся как карточки */
	function pageModules(block) {
		return (db.layout[block] || []).filter((m) => m.enabled);
	}

	/** Все модули блока, включая выключенные — для экрана настроек */
	function allModules(block) {
		return db.layout[block] || [];
	}

	function findModule(id) {
		for (const block of Object.keys(db.layout)) {
			const m = db.layout[block].find((x) => x.id === id);
			if (m) return m;
		}
		return null;
	}

	function toggleModule(id) {
		const m = findModule(id);
		if (!m) return;
		m.enabled = !m.enabled;
		persist();
	}

	function setModuleSettings(id, patch) {
		const m = findModule(id);
		if (!m) return;
		m.settings = { ...m.settings, ...patch };
		persist();
	}

	/** Настройки экземпляра модуля с подставленными значениями по умолчанию */
	function moduleSettings(id) {
		const m = findModule(id);
		if (!m) return {};
		return { ...defaultSettings(m.type), ...(m.settings || {}) };
	}

	/** Добавить модуль в блок. По умолчанию — типовой модуль напоминаний. Возвращает id. */
	function addModule(block, type = 'reminders') {
		if (!MODULE_TYPES[type]) return null;
		const list = db.layout[block];
		if (!list) return null;

		const sameType = list.filter((m) => m.type === type).length;
		const settings = defaultSettings(type);
		if (type === 'reminders') {
			/* «Напоминания», затем «Напоминания 2»: списки независимые,
			   поэтому в настройках их надо различать с первого взгляда */
			settings.title = sameType ? `Напоминания ${sameType + 1}` : 'Напоминания';
		}
		if (type === 'reminder') {
			settings.title = sameType ? `Модуль ${sameType + 1}` : 'Напоминание';
		}

		const meta = MODULE_TYPES[type];
		const id = uid();
		list.push({
			id,
			type,
			block,
			enabled: true,
			settings
		});

		// событий старого модуля нет — менялась только раскладка
		persist();
		return id;
	}

	function removeModule(id) {
		for (const block of Object.keys(db.layout)) {
			const before = db.layout[block].length;
			db.layout[block] = db.layout[block].filter((m) => m.id !== id);
			if (db.layout[block].length !== before) {
				persist();
				return true;
			}
		}
		return false;
	}

	/** Переставить модуль внутри блока по списку id */
	function reorderModules(block, orderedIds) {
		const list = db.layout[block];
		if (!list) return;
		const byId = new Map(list.map((m) => [m.id, m]));
		const next = orderedIds.map((id) => byId.get(id)).filter(Boolean);
		for (const m of list) if (!next.includes(m)) next.push(m);
		db.layout[block] = next;
		persist();
	}

	/* ══════════════════════════════════════════════════════════
	   Настройки приложения
	   ══════════════════════════════════════════════════════════ */

	const settings = $derived(db.settings);

	function patchSettings(patch) {
		Object.assign(db.settings, patch);
		persist();
	}

	/**
	 * Инструменты шапки в том порядке, в каком они стоят на экране. Читаем через
	 * normalizeToolsOrder: база может быть старой и не знать про toolsOrder вовсе.
	 */
	const toolsOrder = $derived(normalizeToolsOrder(settings.toolsOrder));

	/** Выключенные инструменты: их нет в шапке, но порядок и настройки за ними сохраняются */
	const toolsOff = $derived(normalizeToolsOff(settings.toolsOff));

	/** То, что реально видно в шапке: порядок минус выключенные */
	const toolsOn = $derived(toolsOrder.filter((key) => !toolsOff.includes(key)));

	/** Переставить инструменты в шапке по списку ключей */
	function reorderTools(orderedKeys) {
		patchSettings({ toolsOrder: normalizeToolsOrder(orderedKeys) });
	}

	/**
	 * Включить или выключить инструмент — тот же жест, что свитчер модуля в блоке.
	 * Состояние звука живёт отдельно (`noiseState`), его гасит сам экран настроек:
	 * хардкорному состоянию незачем знать про Web Audio.
	 */
	function toggleTool(key) {
		const off = toolsOff.includes(key) ? toolsOff.filter((k) => k !== key) : [...toolsOff, key];
		patchSettings({ toolsOff: normalizeToolsOff(off) });
	}

	/** Опустить или поднять все инструменты разом — пункт меню блока */
	function setAllTools(on) {
		patchSettings({ toolsOff: on ? [] : [...toolsOrder] });
	}

	/* ══════════════════════════════════════════════════════════
	   Сон
	   ══════════════════════════════════════════════════════════ */

	/* Пять минут — граница «это ещё не событие». Сон короче пяти минут в дневник не пишем:
	   скорее всего, ребёнок не спал, а просто приложился. Та же граница работает и в обратную сторону:
	   если малыш «проснулся» меньше пяти минут назад, то новое «Уложить» не начинает второй таймер,
	   а продолжает прежнюю запись — в дневнике правится она же, а не появляется вторая. */
	const SLEEP_MIN_MS = 5 * 60 * 1000;

	/** Последняя закрытая запись сна активного ребёнка — к ней возвращаемся при коротком бодрствовании */
	function lastClosedSleep() {
		const cid = db.activeChildId;
		return (
			db.sleep
				.filter((s) => s.end && (s.childId === cid || !s.childId))
				.sort((a, b) => new Date(b.end) - new Date(a.end))[0] || null
		);
	}

	/**
	 * Сколько бодрствования реально прошло после записи `rec`.
	 *
	 * `wakePausedMs` — время коротких снов, которые в дневник не попали: такой сон считается
	 * несостоявшимся, поэтому он не удлиняет бодрствование. Таймер возвращается ровно на ту
	 * отметку, где встал, а не прыгает вперёд на длительность отброшенного сна.
	 * @param {object} rec закрытая запись сна, с которой началось бодрствование
	 * @returns {number} миллисекунды бодрствования
	 */
	function wakeElapsed(rec) {
		if (!rec || !rec.end) return 0;
		const paused = Math.max(0, Number(rec.wakePausedMs) || 0);
		return Math.max(0, Date.now() - new Date(rec.end).getTime() - paused);
	}

	/**
	 * Начать сон. Возвращает `{ status, id }`:
	 * `started` — новая запись, `resumed` — продолжена прежняя (бодрствование было короче пяти минут),
	 * `active` — сон уже идёт, второй таймер не нужен.
	 */
	function sleepStart() {
		const running = open('sleep');
		if (running) return { status: 'active', id: running.id };

		const prev = lastClosedSleep();
		if (prev && wakeElapsed(prev) < SLEEP_MIN_MS) {
			/* Снимаем отметку конца: старт остаётся прежним, таймер просто идёт дальше.
			   Бодрствование отменяется целиком, поэтому и накопленная в нём пауза сгорает —
			   следующему бодрствованию она уже не принадлежит. */
			prev.end = null;
			prev.wakePausedMs = 0;
			touch(prev);
			persist();
			return { status: 'resumed', id: prev.id };
		}

		const iso = nowIso();
		const rec = touch({ id: uid(), childId: db.activeChildId, start: iso, end: null, updatedAt: iso });
		db.sleep.push(rec);
		persist();
		return { status: 'started', id: rec.id };
	}

	/**
	 * Закончить сон. Возвращает `{ status, id }`:
	 * `stopped` — запись закрыта (id нужен тосту «Отмена»), `discarded` — сон был короче пяти минут
	 * и не записан: начатая запись убрана целиком, а её длительность легла в `wakePausedMs`
	 * предыдущей записи, чтобы таймер бодрствования вернулся на прежнюю отметку,
	 * `idle` — закрывать нечего.
	 */
	function sleepStop() {
		const cur = open('sleep');
		if (!cur) return { status: 'idle', id: null };

		const dur = Math.max(0, Date.now() - new Date(cur.start).getTime());
		if (dur < SLEEP_MIN_MS) {
			/* Сон не пишем — но и бодрствование на эти минуты не удлиняем: копим паузу на записи,
			   с которой бодрствование началось. Карточка вычтет её, и таймер встанет ровно там,
			   где остановился перед «Уложить» */
			const prev = lastClosedSleep();
			if (prev) {
				prev.wakePausedMs = Math.max(0, Number(prev.wakePausedMs) || 0) + dur;
				touch(prev);
			}
			db.sleep = db.sleep.filter((s) => s.id !== cur.id);
			persist();
			return { status: 'discarded', id: null };
		}

		cur.end = nowIso();
		touch(cur);
		persist();
		return { status: 'stopped', id: cur.id };
	}

	/* ══════════════════════════════════════════════════════════
	   Кормление
	   ══════════════════════════════════════════════════════════ */

	/* Пауза короче пяти минут — это то же кормление, а не новое */
	const RESUME_GAP = 5 * 60 * 1000;

	/**
	 * Последняя закрытая запись этой груди у активного ребёнка.
	 * @param {'left'|'right'} side сторона
	 * @returns {object|null}
	 */
	function lastClosedBreast(side) {
		const cid = db.activeChildId;
		return (
			db.feedings
				.filter((f) => f.mode === 'breast' && f.side === side && f.end && (f.childId === cid || !f.childId))
				.sort((a, b) => new Date(b.end) - new Date(a.end))[0] || null
		);
	}

	/**
	 * Переключить таймер груди.
	 *
	 * Пауза короче пяти минут не создаёт новую запись: возвращаемся в прежнюю, а время
	 * паузы копим в pausedMs — иначе длительность в дневнике считала бы и перерыв, а
	 * мама, отвлёкшаяся на пелёнку, получила бы сорок минут «у груди» вместо двадцати.
	 *
	 * @param {'left'|'right'} side сторона
	 * @param {boolean} [dual] true — обе груди независимы; false — старт одной закрывает другую
	 * @returns {{ status: 'stopped'|'resumed'|'started', id: string|null }} что произошло и запись, которую это затронуло
	 */
	function breastToggle(side, dual = false) {
		const cur = open('feedings', (f) => f.mode === 'breast' && f.side === side);
		if (cur) {
			cur.end = nowIso();
			touch(cur);
			persist();
			return { status: 'stopped', id: cur.id };
		}

		/* Настройка модуля выключена: начатая одна грудь закрывает вторую,
		   иначе два открытых таймера не смогут существовать одновременно. */
		if (!dual) {
			const other = open('feedings', (f) => f.mode === 'breast' && f.side !== side);
			if (other) {
				other.end = nowIso();
				touch(other);
			}
		}

		/* Была пауза меньше пяти минут — продолжаем ту же запись */
		const prev = lastClosedBreast(side);
		const gap = prev ? Date.now() - new Date(prev.end).getTime() : Infinity;
		if (prev && gap >= 0 && gap < RESUME_GAP) {
			prev.pausedMs = Math.max(0, Number(prev.pausedMs) || 0) + gap;
			prev.end = null;
			touch(prev);
			persist();
			return { status: 'resumed', id: prev.id };
		}

		const iso = nowIso();
		db.feedings.push(
			touch({
				id: uid(),
				childId: db.activeChildId,
				mode: 'breast',
				side,
				start: iso,
				end: null,
				volume: null,
				content: 'milk',
				pausedMs: 0,
				updatedAt: iso
			})
		);
		persist();
		return { status: 'started', id: db.feedings[db.feedings.length - 1].id };
	}

	function addBottle(volume, content = 'milk') {
		const iso = nowIso();
		const id = uid();
		db.feedings.push(
			touch({
				id,
				childId: db.activeChildId,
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
		return id;
	}

	/* ══════════════════════════════════════════════════════════
	   Подгузник и симптомы
	   ══════════════════════════════════════════════════════════ */

	/**
	 * Добавить смену подгузника.
	 *
	 * `time` — момент смены в ISO. Нужен для пропущенной записи: подгузник меняли раньше, а вносим
	 * его сейчас. Не передана или не разбирается — берём текущий момент, как было раньше.
	 * `updatedAt` всегда «сейчас»: это время правки записи, а не самого события.
	 *
	 * @param {string} type
	 * @param {string|null} consistency
	 * @param {string|null} time ISO-строка момента смены
	 * @returns {string} id записи — для тоста «Отмена»
	 */
	function addDiaper(type, consistency = null, time = null) {
		const iso = nowIso();
		const at = time && validDate(time) ? new Date(time).toISOString() : iso;
		const id = uid();
		db.diapers.push(touch({ id, childId: db.activeChildId, type, consistency, time: at, updatedAt: iso }));
		persist();
		return id;
	}

	/** Последняя смена подгузника у активного ребёнка — по ней карточка ловит дубли */
	function lastDiaper() {
		const cid = db.activeChildId;
		return (
			db.diapers
				.filter((d) => d.childId === cid || !d.childId)
				.sort((a, b) => new Date(b.time) - new Date(a.time))[0] || null
		);
	}

	/**
	 * Отметить симптом. Для type: 'custom' название приходит вторым аргументом —
	 * пустое название не сохраняем, иначе в ленте появится безымянная запись.
	 */
	function addSymptom(type, label = '') {
		const iso = nowIso();
		const custom = String(label || '').trim().slice(0, 40);
		if (type === 'custom' && !custom) return false;
		const rec = { id: uid(), childId: db.activeChildId, type, time: iso, updatedAt: iso };
		if (type === 'custom') rec.label = custom;
		db.symptoms.push(touch(rec));
		persist();
		/* id, а не true: тост «Отмена» удаляет конкретную запись */
		return rec.id;
	}

	/**
	 * Свой список симптомов карточки: названия, которые пользователь сохранил,
	 * чтобы не набирать их заново. Сами записи живут в `symptoms` с type: 'custom'.
	 */
	function addCustomSymptom(label) {
		const name = String(label || '').trim().slice(0, 40);
		if (!name) return false;
		const list = db.settings.customSymptoms || (db.settings.customSymptoms = []);
		if (list.length >= 30) return false;
		if (list.some((v) => v.toLowerCase() === name.toLowerCase())) return false;
		list.push(name);
		persist();
		return true;
	}

	function removeCustomSymptom(label) {
		const name = String(label || '').trim();
		const list = db.settings.customSymptoms || [];
		const next = list.filter((v) => v !== name);
		if (next.length === list.length) return false;
		db.settings.customSymptoms = next;
		persist();
		return true;
	}

	/* ══════════════════════════════════════════════════════════
	   Лекарства (ребёнок и родитель равноправны)
	   ══════════════════════════════════════════════════════════ */


	const medCollection = (owner) => (owner === 'parent' || owner === 'mom' ? 'medsParent' : 'medsChild');

	/**
	 * Режим приёма: `time` — ближайший приём (ISO, пустая строка у старых записей),
	 * `repeat` — 'daily' для серии, иначе разово.
	 */
	function addMed(owner, { name, dose = '', time = '', repeat = 'once', schedule = '' }) {
		const iso = nowIso();
		const id = uid();
		db[medCollection(owner)].push(
			touch({
				id,
				childId: db.activeChildId,
				name,
				dose,
				schedule,
				time,
				repeat: repeat === 'daily' ? 'daily' : 'once',
				reminderId: null,
				updatedAt: iso
			})
		);
		persist();
		return id;
	}

	/** Правка строки: название, дозировка, время и регулярность */
	function updateMed(owner, id, patch = {}) {
		const med = db[medCollection(owner)].find((m) => m.id === id);
		if (!med) return null;
		Object.assign(med, patch);
		touch(med);
		persist();
		return med;
	}

	/** Копия режима: тот же препарат в другое время суток (+1 ч, время правят в форме) */
	function duplicateMed(owner, id) {
		const med = db[medCollection(owner)].find((m) => m.id === id);
		if (!med) return null;
		const time = med.time ? new Date(new Date(med.time).getTime() + 60 * 60 * 1000).toISOString() : '';
		const copy = touch({ ...med, id: uid(), time, reminderId: null, updatedAt: nowIso() });
		db[medCollection(owner)].push(copy);
		persist();
		return copy;
	}

	function removeMed(owner, id) {
		const key = medCollection(owner);
		db[key] = db[key].filter((m) => m.id !== id);
		persist();
	}

	/** Фиксирует факт приёма с точным временем */
	function takeMed(owner, medId) {
		const iso = nowIso();
		const norm = owner === 'parent' || owner === 'mom' ? 'parent' : 'child';
		const med = (db[medCollection(norm)] || []).find((m) => m.id === medId);
		db.medLogs.push(
			touch({
				id: uid(),
				medId,
				owner: norm,
				time: iso,
				/* Копия названия и дозы: в дневнике и отчёте строка остаётся читаемой,
				   даже если препарат потом удалят из аптечки */
				label: med?.name || '',
				dose: med?.dose || '',
				updatedAt: iso
			})
		);
		persist();
	}

	/** Отмена приёма: снимаем последнюю запись по препарату за сегодня */
	function untakeMed(owner, medId) {
		const norm = owner === 'parent' || owner === 'mom' ? 'parent' : 'child';
		const day = todayStr();
		const own = db.medLogs
			.filter((l) => l.medId === medId && l.owner === norm && dateToStr(new Date(l.time)) === day)
			.sort((a, b) => new Date(b.time) - new Date(a.time));
		if (!own.length) return false;
		db.medLogs = db.medLogs.filter((l) => l.id !== own[0].id);
		persist();
		return true;
	}

	function meds(owner) {
		return db[medCollection(owner)];
	}

	function medLogsToday(owner) {
		const day = todayStr();
		const norm = owner === 'parent' || owner === 'mom' ? 'parent' : 'child';
		return db.medLogs.filter((l) => l.owner === norm && dateToStr(new Date(l.time)) === day);
	}

	/* ══════════════════════════════════════════════════════════
	   Купание
	   ══════════════════════════════════════════════════════════ */

	function bathStart() {
		if (open('baths')) return;
		const iso = nowIso();
		db.baths.push(touch({ id: uid(), childId: db.activeChildId, start: iso, end: null, updatedAt: iso }));
		persist();
	}

	function bathStop() {
		const cur = open('baths');
		if (!cur) return null;
		cur.end = nowIso();
		touch(cur);
		persist();
		return cur.id;
	}

	/* ══════════════════════════════════════════════════════════
	   Питание родителя, вода, заметки
	   ══════════════════════════════════════════════════════════ */

	function addMeal({ mealType = 'snack', products = '', isNew = false } = {}) {
		const iso = nowIso();
		const id = uid();
		db.meals.push(
			touch({
				id,
				childId: db.activeChildId,
				mealType,
				products,
				isNew,
				reaction: null,
				time: iso,
				updatedAt: iso
			})
		);
		persist();
		return id;
	}

	/* Реакция на приём: ключ из REACTION либо своя подпись (reaction='custom') */
	function setMealReaction(id, reaction, label = '') {
		const meal = db.meals.find((m) => m.id === id);
		if (!meal) return;
		if (reaction === 'custom') {
			const clean = String(label).trim().slice(0, 40);
			if (!clean) return;
			meal.reaction = 'custom';
			meal.reactionLabel = clean;
		} else {
			meal.reaction = REACTION[reaction] ? reaction : null;
			delete meal.reactionLabel;
		}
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

	const waterToday = $derived(db.water[todayStr()] || 0);

	function addNote(text) {
		const clean = String(text || '').trim().slice(0, 2000);
		if (!clean) return null;
		const iso = nowIso();
		const id = uid();
		db.notes.push(touch({ id, childId: db.activeChildId, text: clean, time: iso, updatedAt: iso }));
		persist();
		/* id нужен вызывающему: тост «Отмена» убирает именно эту запись */
		return id;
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

	/* ══════════════════════════════════════════════════════════
	   Универсальные правки записей из ленты дневника
	   ══════════════════════════════════════════════════════════ */

	/** Найти запись по имени коллекции; null — коллекции или записи нет */
	function findRecord(collection, id) {
		const list = db[collection];
		if (!Array.isArray(list)) return null;
		return list.find((e) => e.id === id) || null;
	}

	/** Частичная правка записи любой коллекции: патч накладывается поверх полей */
	function updateRecord(collection, id, patch) {
		const rec = findRecord(collection, id);
		if (!rec) return;
		Object.assign(rec, patch);
		touch(rec);
		persist();
	}

	/** Удалить запись любой коллекции */
	function removeRecord(collection, id) {
		if (!Array.isArray(db[collection])) return;
		db[collection] = db[collection].filter((e) => e.id !== id);
		persist();
	}

	/* ══════════════════════════════════════════════════════════
	   Универсальный модуль: произвольные отметки
	   ══════════════════════════════════════════════════════════ */

	function genericItems(moduleId) {
		return db.generic
			.filter((g) => g.moduleId === moduleId)
			.sort((a, b) => new Date(b.time) - new Date(a.time));
	}

	function addGeneric(moduleId, { title = '', time = null } = {}) {
		const clean = String(title || '').trim().slice(0, 120);
		if (!clean) return null;
		const id = uid();
		db.generic.push(touch({ id, moduleId, title: clean, time: time || nowIso(), done: false, updatedAt: nowIso() }));
		persist();
		return id;
	}

	function toggleGeneric(id) {
		const item = db.generic.find((g) => g.id === id);
		if (!item) return;
		item.done = !item.done;
		item.doneAt = item.done ? nowIso() : null;
		touch(item);
		persist();
	}

	function removeGeneric(id) {
		db.generic = db.generic.filter((g) => g.id !== id);
		persist();
	}

	/* ══════════════════════════════════════════════════════════
	   Напоминания
	   ══════════════════════════════════════════════════════════ */

	function addReminder({ moduleId = null, title, time, repeat = 'once' }) {
		const iso = nowIso();
		const id = uid();
		db.reminders.push(
			touch({
				id,
				moduleId: moduleId || null,
				title,
				time: new Date(time).toISOString(),
				repeat: repeat === 'daily' ? 'daily' : 'once',
				done: false,
				doneAt: null,
				lastNotifiedAt: null,
				createdAt: iso,
				updatedAt: iso
			})
		);
		persist();
		return id;
	}

	/**
	 * Отметить выполненным. У повторяющегося серия не заканчивается: текущий раз
	 * считается прожитым, а время уезжает на ближайшее будущее того же часа.
	 * @returns {string|null} ISO следующего наступления либо null, если напоминание разовое
	 */
	function setReminderDone(id, done = true) {
		const r = db.reminders.find((x) => x.id === id);
		if (!r) return null;
		if (done && r.repeat === 'daily') {
			r.time = repeatNext(r.time) || r.time;
			r.done = false;
			r.lastNotifiedAt = null;
			r.doneAt = nowIso();
			touch(r);
			persist();
			return r.time;
		}
		r.done = done;
		r.doneAt = done ? nowIso() : null;
		touch(r);
		persist();
		return null;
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

	/**
	 * «Очистить пропущенные» в колокольчике. Ставим метку времени: всё, что наступило не позже неё,
	 * больше не считается просроченным. Записи о приёме и отметки «выполнено» не создаются —
	 * очистка не выдумывает данные, а только снимает старые напоминания с глаз.
	 */
	function clearMissedNotifications() {
		db.settings.missedClearedAt = nowIso();
		persist();
	}

	/** Модуль напоминаний, забирающий записи без moduleId: первый включённый по раскладке */
	function legacyReminderOwner() {
		/* Сначала типовой модуль, потом старый конструктор `reminder`:
		   записи без moduleId должны найти свой список на прошлой раскладке. */
		for (const type of ['reminders', 'reminder']) {
			for (const block of ['child', 'parent', 'stats']) {
				const found = (db.layout[block] || []).find(
					(m) => m.type === type && m.enabled !== false
				);
				if (found) return found.id;
			}
		}
		return null;
	}

	/**
	 * Напоминания одного модуля. Записи без moduleId пришли из базы до v4 —
	 * они достаются первому модулю, иначе одна запись всплыла бы в каждом списке.
	 * @returns {object[]}
	 */
	function remindersFor(moduleId) {
		if (!moduleId) return [];
		const owner = legacyReminderOwner();
		return db.reminders.filter((r) => (r.moduleId ? r.moduleId === moduleId : owner === moduleId));
	}

	const pendingReminders = $derived.by(() => {
		const t = Date.now();
		return db.reminders.filter((r) => !r.done && new Date(r.time).getTime() <= t);
	});

	/* ══════════════════════════════════════════════════════════
	   Бэкап
	   ══════════════════════════════════════════════════════════ */

	function exportBackup() {
		const data = JSON.stringify($state.snapshot(db), null, 2);
		const blob = new Blob([data], { type: 'application/json' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `baby-tracker-${todayStr()}.json`;
		a.click();
		URL.revokeObjectURL(url);
	}

	function importBackup(text) {
		try {
			const parsed = JSON.parse(text);
			if (!parsed || typeof parsed !== 'object') return { ok: false, error: 'ожидался объект' };
			const next = migrate(parsed);
			Object.assign(db, next);
			persist();
			return { ok: true };
		} catch (e) {
			return { ok: false, error: e.message };
		}
	}

	function resetAll() {
		const fresh = defaultDb();
		Object.assign(db, fresh);
		removeKey(DB_KEY);
		persist();
	}

	return {
		db,
		persist,
		hydrate,

		/* дети */
		get children() {
			return children;
		},
		get activeChild() {
			return activeChild;
		},
		addChild,
		updateChild,
		removeChild,
		setActiveChild,

		/* родители */
		get parents() {
			return parents;
		},
		get activeParent() {
			return activeParent;
		},
		addParent,
		updateParent,
		removeParent,
		setActiveParent,

		/* авторизация */
		get auth() {
			return auth;
		},
		requestCode,
		signIn,
		signOut,

		/* раскладка */
		get layout() {
			return layout;
		},
		pageModules,
		allModules,
		findModule,
		toggleModule,
		setModuleSettings,
		moduleSettings,
		addModule,
		removeModule,
		reorderModules,

		/* настройки */
		get settings() {
			return settings;
		},
		patchSettings,

		/* инструменты шапки (шум, колокольчик) */
		get toolsOrder() {
			return toolsOrder;
		},
		get toolsOff() {
			return toolsOff;
		},
		get toolsOn() {
			return toolsOn;
		},
		reorderTools,
		toggleTool,
		setAllTools,

		/* сон */
		get activeSleep() {
			return open('sleep');
		},
		sleepStart,
		sleepStop,

		/* кормление */
		breastActive: (side) => open('feedings', (f) => f.mode === 'breast' && f.side === side),
		breastToggle,
		addBottle,

		/* подгузник / симптомы */
		addDiaper,
		lastDiaper,
		addSymptom,
		addCustomSymptom,
		removeCustomSymptom,

		/* лекарства */
		meds,
		addMed,
		updateMed,
		duplicateMed,
		removeMed,
		takeMed,
		untakeMed,
		medLogsToday,

		/* купание */
		get activeBath() {
			return open('baths');
		},
		bathStart,
		bathStop,

		/* родитель */
		addMeal,
		setMealReaction,
		removeMeal,
		waterAdd,
		get waterToday() {
			return waterToday;
		},
		addNote,
		updateNote,
		removeNote,

		/* правки записей из дневника */
		findRecord,
		updateRecord,
		removeRecord,

		/* универсальные модули */
		genericItems,
		addGeneric,
		toggleGeneric,
		removeGeneric,

		/* напоминания */
		remindersFor,
		addReminder,
		setReminderDone,
		markReminderNotified,
		removeReminder,
		clearMissedNotifications,
		get pendingReminders() {
			return pendingReminders;
		},

		/* бэкап */
		exportBackup,
		importBackup,
		resetAll,

		/* утилиты */
		get collections() {
			return COLL;
		}
	};
}
