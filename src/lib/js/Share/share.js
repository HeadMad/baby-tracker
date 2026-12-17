/**
 * ShareModule — снимок ребёнка для ссылки-приглашения и его импорт на другое устройство.
 *
 * Формат снимка: { v, child: { name, birthDate, sex, avatar }, records: { ... }, total }.
 * В снимок попадают только записи, привязанные к этому ребёнку. При импорте все id
 * пересоздаются, чтобы копия не конфликтовала с локальными данными получателя.
 */

import { base } from '$app/paths';
import { uid } from '../Id/id.js';
import { cleanEvent } from '../Db/db.js';

/** Коллекции, которые принадлежат ребёнку и переносятся ссылкой. */
export const SHARE_KINDS = [
	'sleep',
	'feedings',
	'diapers',
	'baths',
	'symptoms',
	'medsChild'
];

const MAX_AVATAR = 200000;
const MAX_PER_KIND = 5000;
const ACCEPTED_KEY = 'bt_accepted_shares';

function cleanAvatar(value) {
	if (typeof value !== 'string') return '';
	if (!value.startsWith('data:image/')) return '';
	return value.slice(0, MAX_AVATAR);
}

function isoNow() {
	return new Date().toISOString();
}

/** Снимок профиля и записей ребёнка из локальной базы. null — ребёнка нет. */
export function buildChildSnapshot(db, childId) {
	const child = (db?.children || []).find((c) => c.id === childId);
	if (!child) return null;

	const records = {};
	let total = 0;

	for (const kind of SHARE_KINDS) {
		const list = Array.isArray(db?.[kind]) ? db[kind] : [];
		const picked = list
			.filter((r) => r && r.childId === childId)
			.slice(-MAX_PER_KIND)
			.map((r) => ({ ...r }));
		records[kind] = picked;
		total += picked.length;
	}

	const medIds = new Set(records.medsChild.map((m) => m.id).filter(Boolean));
	const logs = (Array.isArray(db?.medLogs) ? db.medLogs : [])
		.filter((l) => l && medIds.has(l.medId))
		.slice(-MAX_PER_KIND)
		.map((l) => ({ ...l }));
	records.medLogs = logs;
	total += logs.length;

	return {
		v: 1,
		child: {
			name: String(child.name || 'Малыш').trim().slice(0, 40) || 'Малыш',
			birthDate: /^\d{4}-\d{2}-\d{2}$/.test(child.birthDate || '') ? child.birthDate : null,
			sex: ['m', 'f'].includes(child.sex) ? child.sex : '',
			avatar: cleanAvatar(child.avatar)
		},
		records,
		total,
		exportedAt: isoNow()
	};
}

/**
 * Подготовить импорт снимка в локальную базу.
 * Возвращает новый профиль ребёнка и очищенные записи с новыми id.
 * Саму базу не меняет — это делает TrackerState.
 */
export function prepareShareImport(payload) {
	if (!payload || typeof payload !== 'object') {
		return { ok: false, error: 'Некорректные данные приглашения' };
	}

	const srcChild = payload.child && typeof payload.child === 'object' ? payload.child : {};
	const child = {
		id: uid(),
		name: String(srcChild.name || 'Малыш').trim().slice(0, 40) || 'Малыш',
		birthDate: /^\d{4}-\d{2}-\d{2}$/.test(srcChild.birthDate || '') ? srcChild.birthDate : null,
		sex: ['m', 'f'].includes(srcChild.sex) ? srcChild.sex : '',
		avatar: cleanAvatar(srcChild.avatar),
		updatedAt: isoNow()
	};

	const records = {};
	const medMap = new Map();
	let total = 0;

	for (const kind of SHARE_KINDS) {
		const list = Array.isArray(payload.records?.[kind]) ? payload.records[kind] : [];
		const out = [];
		for (const raw of list.slice(0, MAX_PER_KIND)) {
			if (!raw || typeof raw !== 'object') continue;
			const next = { ...raw, id: uid(), childId: child.id };
			let clean;
			if (kind === 'medsChild') {
				const oldId = typeof raw.id === 'string' ? raw.id : '';
				clean = cleanEvent(next, kind);
				if (clean) {
					if (oldId) medMap.set(oldId, clean.id);
					clean.reminderId = null;
				}
			} else {
				clean = cleanEvent(next, kind);
			}
			if (clean) out.push(clean);
		}
		records[kind] = out;
		total += out.length;
	}

	const logSrc = Array.isArray(payload.records?.medLogs) ? payload.records.medLogs : [];
	const logs = [];
	for (const raw of logSrc.slice(0, MAX_PER_KIND)) {
		if (!raw || typeof raw !== 'object') continue;
		const medId = medMap.get(String(raw.medId || ''));
		if (!medId) continue;
		const clean = cleanEvent(
			{ ...raw, id: uid(), medId, owner: 'child' },
			'medLogs'
		);
		if (clean) logs.push(clean);
	}
	records.medLogs = logs;
	total += logs.length;

	return { ok: true, child, records, total };
}

/** Короткий отпечаток снимка: локально пропускаем отправку, если ничего не изменилось. */
export function snapshotFingerprint(snapshot) {
	const text = JSON.stringify(snapshot || {});
	let h = 2166136261;
	for (let i = 0; i < text.length; i += 1) {
		h ^= text.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return `${(h >>> 0).toString(16)}:${text.length}`;
}

/** Ссылка на страницу принятия приглашения. */
export function shareUrl(token) {
	if (typeof window === 'undefined') return `${base || ''}/share/?t=${token}`;
	return `${window.location.origin}${base || ''}/share/?t=${encodeURIComponent(token)}`;
}

/** Скопировать текст в буфер обмена; возвращает true при успехе. */
export async function copyText(text) {
	try {
		if (navigator?.clipboard?.writeText) {
			await navigator.clipboard.writeText(text);
			return true;
		}
	} catch {
		/* ниже резервный способ */
	}
	try {
		const area = document.createElement('textarea');
		area.value = text;
		area.setAttribute('readonly', '');
		area.style.position = 'fixed';
		area.style.opacity = '0';
		document.body.appendChild(area);
		area.select();
		const ok = document.execCommand('copy');
		document.body.removeChild(area);
		return ok;
	} catch {
		return false;
	}
}

/** Запомнить, что приглашение уже принимали в этом браузере (по id, не по токену). */
export function rememberAcceptedShare(id) {
	if (!id || typeof localStorage === 'undefined') return;
	try {
		const list = JSON.parse(localStorage.getItem(ACCEPTED_KEY) || '[]');
		const next = Array.isArray(list) ? list : [];
		if (!next.includes(id)) next.unshift(id);
		localStorage.setItem(ACCEPTED_KEY, JSON.stringify(next.slice(0, 30)));
	} catch {
		/* приватный режим — просто не запоминаем */
	}
}

/** Принимали ли это приглашение в браузере раньше. */
export function wasAcceptedShare(id) {
	if (!id || typeof localStorage === 'undefined') return false;
	try {
		const list = JSON.parse(localStorage.getItem(ACCEPTED_KEY) || '[]');
		return Array.isArray(list) && list.includes(id);
	} catch {
		return false;
	}
}
