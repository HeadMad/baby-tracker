<script>
	/**
	 * AuthModal — единый аккаунт для всех способов входа.
	 *
	 * Почта (ссылка/код из письма), Telegram (deep-link на бота) и Google
	 * привязываются к одному user_id Supabase. Уже войдя, можно привязать
	 * недостающий способ входа или отвязать Telegram.
	 */
	import { onDestroy, onMount } from 'svelte';
	import UiModal from '$lib/svelte/ui/UiModal/index.js';
	import UiField from '$lib/svelte/ui/UiField/index.js';
	import UiSegmented from '$lib/svelte/ui/UiSegmented/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import { uiState, toastState, authState } from '$lib/svelte/state/index.js';
	import { GOOGLE_ENABLED, TELEGRAM_BOT } from '$lib/js/Auth/index.js';

	let { onclose = null } = $props();

	let tab = $state('email');
	let email = $state('');
	let code = $state('');
	let sent = $state(false);
	let addEmail = $state('');
	let pollTimer = null;
	let pollAttempts = 0;

	const auth = authState;

	const tabs = [
		{ value: 'email', label: 'Почта' },
		{ value: 'telegram', label: 'Telegram' }
	];

	const METHODS = [
		{ key: 'email', label: 'Почта' },
		{ key: 'google', label: 'Google' },
		{ key: 'telegram', label: 'Telegram' }
	];

	onMount(() => {
		authState.init();
	});

	onDestroy(() => stopPolling());

	function stopPolling() {
		if (pollTimer) {
			clearInterval(pollTimer);
			pollTimer = null;
		}
	}

	function close() {
		stopPolling();
		authState.clearPending();
		onclose?.();
		uiState.close();
	}

	async function sendEmail() {
		const res = await authState.sendEmail(email);
		if (!res.ok) {
			toastState.push(res.error, 'warn');
			return;
		}
		sent = true;
		toastState.push('Письмо отправлено — проверьте почту', 'ok');
	}

	async function verifyCode() {
		const res = await authState.verifyEmail(email, code);
		if (!res.ok) {
			toastState.push(res.error, 'warn');
			return;
		}
		toastState.push('Вход выполнен', 'ok');
		close();
	}

	async function googleLogin() {
		const res = await authState.signInWithGoogle();
		if (!res.ok) toastState.push(res.error, 'warn');
	}

	async function googleLink() {
		const res = await authState.linkGoogle();
		if (!res.ok) toastState.push(res.error, 'warn');
	}

	function startPolling(kind) {
		stopPolling();
		pollAttempts = 0;
		pollTimer = setInterval(async () => {
			pollAttempts += 1;
			if (pollAttempts > 60) {
				stopPolling();
				authState.clearPending();
				toastState.push('Не дождались подтверждения — попробуйте ещё раз', 'warn');
				return;
			}
			const res =
				kind === 'login'
					? await authState.pollTelegramLogin()
					: await authState.pollTelegramLink();
			if (!res.ok) {
				stopPolling();
				toastState.push(res.error, 'warn');
				return;
			}
			if (res.status === 'confirmed') {
				stopPolling();
				toastState.push(
					kind === 'login' ? 'Вход через Telegram выполнен' : 'Telegram привязан',
					'ok'
				);
				if (kind === 'login') close();
			}
		}, 2500);
	}

	async function startTelegramLogin() {
		const res = await authState.startTelegramLogin();
		if (!res.ok) {
			toastState.push(res.error, 'warn');
			return;
		}
		startPolling('login');
	}

	async function startTelegramLink() {
		const res = await authState.startTelegramLink();
		if (!res.ok) {
			toastState.push(res.error, 'warn');
			return;
		}
		startPolling('link');
	}

	function openTelegram() {
		if (auth.pending?.deepLink) window.open(auth.pending.deepLink, '_blank', 'noopener');
	}

	async function submitAddEmail() {
		const res = await authState.linkEmail(addEmail);
		if (!res.ok) {
			toastState.push(res.error, 'warn');
			return;
		}
		addEmail = '';
		toastState.push('Письмо для подтверждения почты отправлено', 'ok');
	}

	async function unlinkTelegram() {
		const res = await authState.unlinkTelegram();
		if (!res.ok) {
			toastState.push(res.error, 'warn');
			return;
		}
		toastState.push('Telegram отвязан', 'info');
	}

	async function signOut() {
		await authState.signOut();
		toastState.push('Вы вышли', 'info');
		close();
	}
</script>

<UiModal
	open={true}
	title="Вход"
	description="Один аккаунт — почта, Telegram и Google"
	onclose={close}
>
	{#if !auth.configured}
		<p class="hint">
			<UiIcon name="warn" size={14} />
			Синхронизация не настроена: не заданы PUBLIC_SUPABASE_URL и
			PUBLIC_SUPABASE_PUBLISHABLE_KEY.
		</p>
	{:else if auth.user}
		<div class="signed">
			<UiIcon name="check" size={22} />
			<div>
				<strong>Вы вошли</strong>
				<p class="muted">{auth.telegramOnly ? 'аккаунт Telegram' : auth.email || 'аккаунт'}</p>
			</div>
		</div>

		<p class="hint">
			<UiIcon name="shield" size={14} />
			Все способы входа ниже открывают один и тот же аккаунт и одни и те же данные.
		</p>

		<div class="methods">
			{#each METHODS as item (item.key)}
				<div class="method" class:on={auth.methods.includes(item.key)}>
					<span class="dot"></span>
					<span class="m-label">{item.label}</span>
					{#if auth.methods.includes(item.key)}
						<UiIcon name="check" size={15} />
					{/if}
				</div>
			{/each}
		</div>

		<div class="gap"></div>

		{#if auth.pending?.kind === 'link'}
			<p class="hint">
				<UiIcon name="upload" size={14} />
				Нажмите «Открыть Telegram» и отправьте боту команду Start — привязка завершится сама.
			</p>
			<UiButton variant="primary" icon="upload" block onclick={openTelegram}>
				Открыть @{TELEGRAM_BOT}
			</UiButton>
			<button class="link" onclick={() => authState.clearPending()}>Отменить</button>
		{:else if !auth.telegramLinked}
			<UiButton variant="soft" icon="shield" block onclick={startTelegramLink} disabled={auth.busy}>
				Привязать Telegram
			</UiButton>
		{:else}
			<UiButton
				variant="ghost"
				icon="x"
				block
				onclick={unlinkTelegram}
				disabled={auth.busy || auth.telegramOnly}
			>
				Отвязать Telegram
			</UiButton>
		{/if}

		{#if auth.telegramOnly}
			<p class="hint">
				<UiIcon name="warn" size={14} />
				Сначала добавьте настоящую почту — иначе после отвязки Telegram войти будет нечем.
			</p>
		{/if}

		<div class="gap"></div>

		{#if !auth.methods.includes('email') || auth.telegramOnly}
			<UiField
				label={auth.telegramOnly ? 'Добавить почту к аккаунту' : 'Почта'}
				type="email"
				bind:value={addEmail}
				placeholder="you@example.com"
				inputmode="email"
				autocomplete="email"
			/>
			<UiButton variant="soft" icon="bell" block onclick={submitAddEmail} disabled={auth.busy}>
				{auth.telegramOnly ? 'Привязать почту' : 'Добавить почту'}
			</UiButton>
		{/if}

		{#if GOOGLE_ENABLED && !auth.methods.includes('google')}
			<UiButton variant="soft" icon="shield" block onclick={googleLink} disabled={auth.busy}>
				Привязать Google
			</UiButton>
		{/if}
	{:else}
		<UiSegmented options={tabs} bind:value={tab} ariaLabel="Способ входа" />

		<div class="gap"></div>

		{#if tab === 'email'}
			<UiField
				label="Почта"
				type="email"
				bind:value={email}
				placeholder="you@example.com"
				inputmode="email"
				autocomplete="email"
			/>
			{#if !sent}
				<UiButton variant="soft" icon="bell" block onclick={sendEmail} disabled={auth.busy}>
					Отправить ссылку и код
				</UiButton>
			{:else}
				<p class="hint">
					<UiIcon name="check" size={14} />
					Письмо отправлено на {email}. Перейдите по ссылке — вход произойдёт автоматически.
					Если в письме есть код, введите его:
				</p>
				<UiField
					label="Код из письма"
					bind:value={code}
					placeholder="000000"
					maxlength={10}
					inputmode="numeric"
					autocomplete="one-time-code"
				/>
				<UiButton variant="soft" icon="check" block onclick={verifyCode} disabled={auth.busy}>
					Войти по коду
				</UiButton>
				<button class="link" onclick={() => (sent = false)}>Отправить ещё раз</button>
			{/if}
		{:else}
			<p class="hint">
				<UiIcon name="shield" size={14} />
				Вход через бота @{TELEGRAM_BOT}: откроется Telegram, отправьте команду Start — приложение
				войдёт в тот же аккаунт автоматически.
			</p>
			{#if auth.pending?.kind === 'login'}
				<UiButton variant="primary" icon="upload" block onclick={openTelegram}>
					Открыть @{TELEGRAM_BOT}
				</UiButton>
				<p class="hint">Ждём подтверждения в Telegram…</p>
			{:else}
				<UiButton variant="soft" icon="shield" block onclick={startTelegramLogin} disabled={auth.busy}>
					Войти через Telegram
				</UiButton>
			{/if}

			{#if GOOGLE_ENABLED}
				<div class="gap"></div>
				<UiButton variant="soft" icon="shield" block onclick={googleLogin} disabled={auth.busy}>
					Войти через Google
				</UiButton>
			{/if}
		{/if}

		<p class="hint">
			<UiIcon name="shield" size={13} />
			Первый вход создаёт аккаунт, остальные способы привязываются к нему кнопками.
		</p>
	{/if}

	{#snippet footer()}
		<UiButton variant="ghost" onclick={close}>Отмена</UiButton>
		{#if auth.user}
			<UiButton variant="danger" icon="x" onclick={signOut}>Выйти</UiButton>
		{/if}
	{/snippet}
</UiModal>

<style>
	.gap {
		height: var(--sp-6);
	}
	.link {
		background: none;
		border: none;
		color: var(--accent);
		font-size: var(--fs-sm);
		font-weight: 600;
		padding: 0;
		cursor: pointer;
		margin-bottom: var(--sp-6);
	}
	.hint {
		display: flex;
		gap: var(--sp-3);
		align-items: flex-start;
		line-height: 1.45;
	}
	.hint :global(svg) {
		flex-shrink: 0;
		margin-top: 2px;
	}
	.signed {
		display: flex;
		align-items: center;
		gap: var(--sp-5);
		padding: var(--sp-6);
		border-radius: var(--r-md);
		background: var(--card2);
		margin-bottom: var(--sp-6);
		color: var(--mint);
	}
	.signed strong {
		color: var(--text);
	}
	.methods {
		display: grid;
		gap: var(--sp-2);
		margin: var(--sp-5) 0;
	}
	.method {
		display: flex;
		align-items: center;
		gap: var(--sp-4);
		padding: var(--sp-4) var(--sp-5);
		border-radius: var(--r-md);
		background: var(--card2);
		color: var(--muted);
	}
	.method.on {
		color: var(--text);
	}
	.method .dot {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--card);
	}
	.method.on .dot {
		background: var(--mint);
	}
	.method .m-label {
		flex: 1;
	}
</style>
