/**
 * AuthState — реактивное состояние единого аккаунта Supabase.
 *
 * Держит пользователя, способы входа и ожидающий Telegram-вход/привязку.
 * Сессию хранит сам supabase-js (localStorage), здесь только отображение.
 */

import * as auth from '$lib/js/Auth/index.js';

export default function createAuthState() {
	const state = $state({
		ready: false,
		configured: auth.isConfigured(),
		user: null, // { id, email }
		email: '',
		methods: [], // email | google | telegram
		telegramLinked: false,
		telegramOnly: false,
		busy: false,
		pending: null // { kind: 'login'|'link', code, deepLink, startedAt }
	});

	let started = false;

	async function syncProfile() {
		if (!state.user) return;
		const res = await auth.telegramLinkStatus();
		if (!res.ok) return;
		state.telegramLinked = Boolean(res.linked);
		const others = state.methods.filter((m) => m !== 'telegram');
		state.methods = res.linked ? [...others, 'telegram'] : others;
	}

	function applySession(session) {
		const user = session?.user;
		if (!user) {
			state.user = null;
			state.email = '';
			state.methods = [];
			state.telegramLinked = false;
			state.telegramOnly = false;
			state.pending = null;
			return;
		}
		state.user = { id: user.id, email: user.email || '' };
		state.email = user.email || '';
		state.methods = auth.identityProviders(user);
		state.telegramOnly = auth.isTelegramEmail(state.email);
		syncProfile();
	}

	async function init() {
		if (started) return;
		started = true;
		if (!state.configured) {
			state.ready = true;
			return;
		}
		const client = auth.getClient();
		if (!client) {
			state.ready = true;
			return;
		}
		const { data } = await client.auth.getSession();
		applySession(data.session);
		auth.onAuthChange((_event, session) => applySession(session));
		await syncProfile();
		state.ready = true;
	}

	async function run(fn) {
		if (state.busy) return { ok: false, error: 'Подождите, запрос уже выполняется' };
		state.busy = true;
		try {
			return await fn();
		} finally {
			state.busy = false;
		}
	}

	function sendEmail(email) {
		return run(() => auth.sendEmailLink(email));
	}

	function verifyEmail(email, code) {
		return run(() => auth.verifyEmailCode(email, code));
	}

	function signInWithGoogle() {
		return run(() => auth.signInWithGoogle());
	}

	async function startTelegramLogin() {
		const res = await run(() => auth.telegramLoginStart());
		if (res.ok) {
			state.pending = {
				kind: 'login',
				code: res.code,
				deepLink: res.deepLink,
				startedAt: Date.now()
			};
		}
		return res;
	}

	async function pollTelegramLogin() {
		if (!state.pending || state.pending.kind !== 'login') {
			return { ok: false, error: 'Вход не запущен' };
		}
		const res = await auth.telegramLoginPoll(state.pending.code);
		if (res.ok && res.status === 'confirmed') state.pending = null;
		if (!res.ok) state.pending = null;
		return res;
	}

	async function startTelegramLink() {
		const res = await run(() => auth.telegramLinkStart());
		if (res.ok) {
			state.pending = {
				kind: 'link',
				code: res.code,
				deepLink: res.deepLink,
				startedAt: Date.now()
			};
		}
		return res;
	}

	async function pollTelegramLink() {
		if (!state.pending || state.pending.kind !== 'link') {
			return { ok: false, error: 'Привязка не запущена' };
		}
		const res = await auth.telegramLinkStatus();
		if (res.ok && res.linked) {
			state.telegramLinked = true;
			if (!state.methods.includes('telegram')) {
				state.methods = [...state.methods, 'telegram'];
			}
			state.pending = null;
			return { ok: true, status: 'confirmed' };
		}
		if (!res.ok) state.pending = null;
		return { ok: true, status: 'pending' };
	}

	function clearPending() {
		state.pending = null;
	}

	function linkGoogle() {
		return run(() => auth.linkGoogle());
	}

	function linkEmail(email) {
		return run(() => auth.linkEmail(email));
	}

	async function unlinkTelegram() {
		const res = await run(() => auth.telegramUnlink());
		if (res.ok) {
			state.telegramLinked = false;
			state.methods = state.methods.filter((m) => m !== 'telegram');
			state.pending = null;
		}
		return res;
	}

	async function signOut() {
		state.pending = null;
		await auth.signOut();
		state.user = null;
		state.email = '';
		state.methods = [];
		state.telegramLinked = false;
		state.telegramOnly = false;
	}

	return {
		get state() {
			return state;
		},
		get ready() {
			return state.ready;
		},
		get configured() {
			return state.configured;
		},
		get user() {
			return state.user;
		},
		get email() {
			return state.email;
		},
		get methods() {
			return state.methods;
		},
		get telegramLinked() {
			return state.telegramLinked;
		},
		get telegramOnly() {
			return state.telegramOnly;
		},
		get busy() {
			return state.busy;
		},
		get pending() {
			return state.pending;
		},
		init,
		sendEmail,
		verifyEmail,
		signInWithGoogle,
		startTelegramLogin,
		pollTelegramLogin,
		startTelegramLink,
		pollTelegramLink,
		clearPending,
		linkGoogle,
		linkEmail,
		unlinkTelegram,
		signOut,
		syncProfile
	};
}
