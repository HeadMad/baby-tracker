/**
 * Auth — единый аккаунт Supabase для всех способов входа.
 *
 * Один пользователь = одна запись auth.users:
 *   • почта (Magic Link / код);
 *   • Google OAuth (штатная identity Supabase);
 *   • Telegram (привязка через Edge Function telegram-auth + bt_profiles.telegram_chat_id).
 *
 * Способы входа не создают отдельных аккаунтов: Telegram-вход ищет привязанный
 * user_id или заводит новый аккаунт со служебной почтой, а привязка Telegram к
 * уже вошедшему пользователю пишет тот же user_id в bt_profiles.
 */

import { createClient } from '@supabase/supabase-js';
import { base } from '$app/paths';

const SUPABASE_URL = import.meta.env.PUBLIC_SUPABASE_URL || '';
const SUPABASE_KEY = import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';
const BOT_USERNAME = (import.meta.env.PUBLIC_TELEGRAM_BOT_USERNAME || 'AguDnevnikBot')
	.replace(/^@/, '');

/** Включать Google-кнопку, только когда провайдер настроен в Supabase. */
export const GOOGLE_ENABLED = import.meta.env.PUBLIC_AUTH_GOOGLE === '1';
export const TELEGRAM_BOT = BOT_USERNAME;
export const TELEGRAM_EMAIL_DOMAIN = 'users.noreply.baby-tracker.ru';

let supabase = null;

export function isConfigured() {
	return Boolean(SUPABASE_URL && SUPABASE_KEY);
}

export function getClient() {
	if (!isConfigured()) return null;
	if (!supabase) {
		supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
			auth: {
				persistSession: true,
				autoRefreshToken: true,
				detectSessionInUrl: true
			}
		});
	}
	return supabase;
}

/** Адрес, куда вернёт после письма/Google — с учётом BASE_PATH. */
export function redirectTo() {
	if (typeof window === 'undefined') return undefined;
	return `${window.location.origin}${base || ''}/`;
}

/** Служебная почта Telegram-аккаунта, пока пользователь не добавил настоящую. */
export function isTelegramEmail(email) {
	return String(email || '').toLowerCase().endsWith(`@${TELEGRAM_EMAIL_DOMAIN}`);
}

/** Список способов входа по user из Supabase. */
export function identityProviders(user) {
	const set = new Set();
	if (user?.email) set.add('email');
	for (const identity of user?.identities || []) {
		if (identity?.provider) set.add(identity.provider);
	}
	return [...set];
}

function errorText(code) {
	switch (code) {
		case 'bad_code':
		case 'bad_json':
			return 'Некорректный запрос';
		case 'expired':
			return 'Ссылка устарела — попробуйте ещё раз';
		case 'consumed':
			return 'Код уже использован — начните заново';
		case 'not_found':
			return 'Код не найден';
		case 'already_linked':
			return 'Telegram уже привязан к аккаунту';
		case 'need_email':
			return 'Сначала добавьте почту — иначе потеряете доступ';
		case 'unauthorized':
			return 'Нужно войти заново';
		case 'bad_token':
			return 'Ссылка повреждена';
		case 'invalid_token':
			return 'Ссылка недействительна';
		case 'revoked':
			return 'Доступ по ссылке отозван';
		case 'share_expired':
			return 'Срок действия ссылки истёк';
		case 'too_large':
			return 'Слишком много записей для одной ссылки';
		case 'child_busy':
			return 'Этот ребёнок уже привязан к другому аккаунту';
		case 'bad_child':
			return 'Не удалось определить ребёнка';
		case 'bad_id':
			return 'Некорректное приглашение';
		case 'no_data':
			return 'Данные по ссылке устарели — попросите новое приглашение';
		case 'child_not_found':
			return 'Ребёнок не найден в аккаунте';
		default:
			return 'Сервер недоступен, попробуйте позже';
	}
}

async function callFunction(fn, action, payload = {}, jwt = null) {
	if (!isConfigured()) return { ok: false, error: 'Не настроено' };
	try {
		const res = await fetch(`${SUPABASE_URL}/functions/v1/${fn}`, {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				apikey: SUPABASE_KEY,
				Authorization: `Bearer ${jwt || SUPABASE_KEY}`
			},
			body: JSON.stringify({ action, ...payload })
		});
		const data = await res.json().catch(() => ({}));
		if (!data || typeof data !== 'object') return { ok: false, error: 'Пустой ответ сервера' };
		if (!data.ok) return { ok: false, error: errorText(data.error), code: data.error };
		return data;
	} catch {
		return { ok: false, error: 'Нет связи с сервером' };
	}
}

async function currentJwt() {
	const client = getClient();
	if (!client) return null;
	const { data } = await client.auth.getSession();
	return data?.session?.access_token || null;
}

/** Отправить письмо со ссылкой и кодом входа. */
export async function sendEmailLink(email) {
	const client = getClient();
	if (!client) return { ok: false, error: 'Не настроено' };
	const clean = String(email || '').trim().toLowerCase();
	if (!clean.includes('@')) return { ok: false, error: 'Похоже, это не почта' };
	const { error } = await client.auth.signInWithOtp({
		email: clean,
		options: { shouldCreateUser: true, emailRedirectTo: redirectTo() }
	});
	if (error) return { ok: false, error: `Не удалось отправить письмо: ${error.message}` };
	return { ok: true };
}

/** Войти по коду из письма. */
export async function verifyEmailCode(email, token) {
	const client = getClient();
	if (!client) return { ok: false, error: 'Не настроено' };
	const cleanEmail = String(email || '').trim().toLowerCase();
	const cleanToken = String(token || '').replace(/\s+/g, '');
	if (!cleanEmail.includes('@')) return { ok: false, error: 'Похоже, это не почта' };
	if (!/^\d{6,10}$/.test(cleanToken)) return { ok: false, error: 'Код — 6–10 цифр' };
	const { error } = await client.auth.verifyOtp({
		email: cleanEmail,
		token: cleanToken,
		type: 'email'
	});
	if (error) return { ok: false, error: `Код не подошёл: ${error.message}` };
	return { ok: true };
}

/** Вход через Google (создаст или найдёт тот же аккаунт по почте). */
export async function signInWithGoogle() {
	const client = getClient();
	if (!client) return { ok: false, error: 'Не настроено' };
	const { error } = await client.auth.signInWithOAuth({
		provider: 'google',
		options: { redirectTo: redirectTo() }
	});
	if (error) return { ok: false, error: `Google недоступен: ${error.message}` };
	return { ok: true };
}

/** Привязать Google к уже вошедшему аккаунту (тот же user_id). */
export async function linkGoogle() {
	const client = getClient();
	if (!client) return { ok: false, error: 'Не настроено' };
	const { error } = await client.auth.linkIdentity({
		provider: 'google',
		options: { redirectTo: redirectTo() }
	});
	if (error) return { ok: false, error: `Не удалось привязать Google: ${error.message}` };
	return { ok: true };
}

/** Добавить/сменить почту у текущего аккаунта. */
export async function linkEmail(email) {
	const client = getClient();
	if (!client) return { ok: false, error: 'Не настроено' };
	const clean = String(email || '').trim().toLowerCase();
	if (!clean.includes('@')) return { ok: false, error: 'Похоже, это не почта' };
	const { error } = await client.auth.updateUser(
		{ email: clean },
		{ emailRedirectTo: redirectTo() }
	);
	if (error) return { ok: false, error: `Не удалось добавить почту: ${error.message}` };
	return { ok: true };
}

/** Шаг 1 входа через Telegram: получить код и deep-link на бота. */
export async function telegramLoginStart() {
	return callFunction('telegram-auth', 'login-start');
}

/** Шаг 2: проверить подтверждение и получить сессию. */
export async function telegramLoginPoll(code) {
	const client = getClient();
	if (!client) return { ok: false, error: 'Не настроено' };
	const res = await callFunction('telegram-auth', 'login-poll', { code });
	if (!res.ok) return res;
	if (res.status === 'pending') return { ok: true, status: 'pending' };
	const { error } = await client.auth.verifyOtp({
		token_hash: res.token_hash,
		type: 'magiclink'
	});
	if (error) return { ok: false, error: `Не удалось войти: ${error.message}` };
	return { ok: true, status: 'confirmed' };
}

/** Шаг 1 привязки Telegram к текущему аккаунту. */
export async function telegramLinkStart() {
	const jwt = await currentJwt();
	if (!jwt) return { ok: false, error: 'Нужно войти в аккаунт' };
	return callFunction('telegram-auth', 'link-start', {}, jwt);
}

/** Привязан ли Telegram к текущему аккаунту. */
export async function telegramLinkStatus() {
	const jwt = await currentJwt();
	if (!jwt) return { ok: false, error: 'Нужно войти в аккаунт' };
	return callFunction('telegram-auth', 'link-status', {}, jwt);
}

/** Отвязать Telegram (только если есть настоящая почта). */
export async function telegramUnlink() {
	const jwt = await currentJwt();
	if (!jwt) return { ok: false, error: 'Нужно войти в аккаунт' };
	return callFunction('telegram-auth', 'unlink', {}, jwt);
}

/** Создать ссылку-приглашение для ребёнка (нужен вход). */
export async function shareCreate({ childId, childName, payload, label, canWrite = true }) {
	const jwt = await currentJwt();
	if (!jwt) return { ok: false, error: 'Нужно войти в аккаунт' };
	const res = await callFunction('share-child', 'create', {
		childId,
		childName,
		payload,
		label,
		canWrite
	}, jwt);
	if (!res.ok && res.code === 'not_found') return { ...res, error: 'Приглашение не найдено' };
	return res;
}

/** Список приглашений ребёнка (нужен вход). */
export async function shareList(childId) {
	const jwt = await currentJwt();
	if (!jwt) return { ok: false, error: 'Нужно войти в аккаунт' };
	return callFunction('share-child', 'list', { childId }, jwt);
}

/** Отозвать приглашение по id (нужен вход). */
export async function shareRevoke(id) {
	const jwt = await currentJwt();
	if (!jwt) return { ok: false, error: 'Нужно войти в аккаунт' };
	const res = await callFunction('share-child', 'revoke', { id }, jwt);
	if (!res.ok && res.code === 'not_found') return { ...res, error: 'Приглашение не найдено' };
	return res;
}

/** Записать актуальный снимок ребёнка в журнал обновлений (нужен вход). */
export async function sharePush({ childId, payload }) {
	const jwt = await currentJwt();
	if (!jwt) return { ok: false, error: 'Нужно войти в аккаунт', code: 'unauthorized' };
	return callFunction('share-child', 'push', { childId, payload }, jwt);
}

/** Все активные приглашения пользователя (для фоновой отправки). */
export async function shareListAll() {
	const jwt = await currentJwt();
	if (!jwt) return { ok: false, error: 'Нужно войти в аккаунт', code: 'unauthorized' };
	return callFunction('share-child', 'listAll', {}, jwt);
}

/** Забрать обновления по токену; since — уже известная версия. */
export async function sharePull({ token, since = 0 }) {
	if (!/^[a-f0-9]{32,128}$/.test(String(token || ''))) {
		return { ok: false, error: errorText('bad_token'), code: 'bad_token' };
	}
	const jwt = await currentJwt();
	return callFunction('share-child', 'pull', { token, since }, jwt);
}

/** Метаданные приглашения по токену из ссылки (вход не нужен). */
export async function sharePeek(token) {
	if (!/^[a-f0-9]{32,128}$/.test(String(token || ''))) {
		return { ok: false, error: errorText('bad_token'), code: 'bad_token' };
	}
	return callFunction('share-child', 'peek', { token });
}

/** Получить снимок ребёнка по токену (вход не нужен, JWT передаём если есть). */
export async function shareAccept(token) {
	if (!/^[a-f0-9]{32,128}$/.test(String(token || ''))) {
		return { ok: false, error: errorText('bad_token'), code: 'bad_token' };
	}
	const jwt = await currentJwt();
	const res = await callFunction('share-child', 'accept', { token }, jwt);
	if (!res.ok && res.code === 'not_found') return { ...res, error: 'Приглашение не найдено' };
	return res;
}

export async function signOut() {
	const client = getClient();
	if (!client) return { ok: true };
	await client.auth.signOut();
	return { ok: true };
}

export function onAuthChange(callback) {
	const client = getClient();
	if (!client) return () => {};
	const { data } = client.auth.onAuthStateChange((event, session) => callback(event, session));
	return () => data.subscription.unsubscribe();
}
