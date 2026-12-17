/**
 * ShareSyncState — фоновая отправка обновлений ребёнка в таблицу `bt_updates`.
 *
 * Работает только у владельца с активным входом: раз в несколько секунд после
 * локального изменения (рост trackerState.revision) проверяет, какие дети открыты
 * по ссылке, и отправляет их JSON-снимок через Edge Function share-child (push).
 * Сервер сам решает, нужно ли поднимать версию: одинаковый снимок не считается
 * обновлением и не продлевает TTL.
 */

import { shareListAll, sharePush } from '$lib/js/Auth/index.js';
import { snapshotFingerprint } from '$lib/js/Share/index.js';

const LS_KEY = 'bt_share_child_ids';
const PUSH_DEBOUNCE_MS = 4000;

export default function createShareSyncState(tracker, auth) {
	const state = $state({
		activeIds: [],
		syncing: false,
		lastAt: null,
		error: ''
	});

	let started = false;
	let timer = null;
	let lastSeenRevision = -1;
	let lastUserId = null;
	const fingerprints = {};

	function readIds() {
		if (typeof localStorage === 'undefined') return [];
		try {
			const raw = JSON.parse(localStorage.getItem(LS_KEY) || '[]');
			return Array.isArray(raw) ? raw.filter((id) => typeof id === 'string' && id) : [];
		} catch {
			return [];
		}
	}

	function writeIds(ids) {
		if (typeof localStorage === 'undefined') return;
		try {
			localStorage.setItem(LS_KEY, JSON.stringify(ids));
		} catch {
			/* приватный режим — просто не запоминаем */
		}
	}

	function rememberIds(ids) {
		const next = [...new Set(ids.filter((id) => typeof id === 'string' && id))];
		state.activeIds = next;
		writeIds(next);
	}

	async function refresh() {
		if (!auth.user) return;
		const res = await shareListAll();
		if (!res.ok) {
			state.error = res.error || '';
			return;
		}
		rememberIds((res.shares || []).map((s) => s.childId));
	}

	async function pushChild(childId) {
		if (!tracker.children.some((c) => c.id === childId)) return;
		const snapshot = tracker.exportChild(childId);
		if (!snapshot) return;
		const fp = snapshotFingerprint(snapshot);
		if (fingerprints[childId] === fp) return;

		const res = await sharePush({ childId, payload: snapshot });
		if (!res.ok) {
			state.error = res.error || '';
			return;
		}
		if (res.skipped) {
			/* Активных приглашений у ребёнка не осталось — сервер удалил запись. */
			rememberIds(state.activeIds.filter((id) => id !== childId));
			delete fingerprints[childId];
			return;
		}
		fingerprints[childId] = fp;
		state.lastAt = Date.now();
		state.error = '';
	}

	async function pushNow() {
		if (!started || !auth.user || state.syncing) return;
		state.syncing = true;
		try {
			if (!state.activeIds.length) await refresh();
			for (const id of [...state.activeIds]) {
				await pushChild(id);
			}
		} finally {
			state.syncing = false;
		}
	}

	function schedule(delay = PUSH_DEBOUNCE_MS) {
		if (!started || !auth.user) return;
		clearTimeout(timer);
		timer = setTimeout(() => {
			timer = null;
			void pushNow();
		}, delay);
	}

	function onWake() {
		if (!auth.user || !state.activeIds.length) return;
		schedule(500);
	}

	function init() {
		if (started) return;
		started = true;
		state.activeIds = readIds();
		if (typeof window !== 'undefined') {
			window.addEventListener('online', onWake);
			document.addEventListener('visibilitychange', () => {
				if (document.visibilityState === 'visible') onWake();
			});
		}
		if (auth.user) {
			void refresh().then(() => schedule(800));
		}
	}

	/** Реактивный «пинок» из layout: изменилась база или пользователь. */
	function tick(revision) {
		if (!started) return;
		const uid = auth.user?.id || null;
		if (revision === lastSeenRevision && uid === lastUserId) return;
		lastSeenRevision = revision;
		lastUserId = uid;
		if (uid) schedule();
	}

	function reset() {
		clearTimeout(timer);
		timer = null;
		rememberIds([]);
		for (const key of Object.keys(fingerprints)) delete fingerprints[key];
		state.error = '';
		lastSeenRevision = -1;
		lastUserId = null;
	}

	return {
		get activeIds() {
			return state.activeIds;
		},
		get syncing() {
			return state.syncing;
		},
		get lastAt() {
			return state.lastAt;
		},
		get error() {
			return state.error;
		},
		init,
		refresh,
		schedule,
		pushNow,
		tick,
		reset
	};
}
