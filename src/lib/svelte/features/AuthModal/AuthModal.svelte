<script>
	/**
	 * AuthModal — вход в аккаунт.
	 *
	 * Два способа: код на почту и вход по почте. Пока это локальная заготовка:
	 * проверки кода и сети нет, статус просто сохраняется в базе. Настоящая
	 * авторизация придёт вместе с Supabase — тогда поменяется только signIn().
	 */
	import UiModal from '$lib/svelte/ui/UiModal/index.js';
	import UiField from '$lib/svelte/ui/UiField/index.js';
	import UiSegmented from '$lib/svelte/ui/UiSegmented/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import { trackerState, uiState, toastState } from '$lib/svelte/state/index.js';

	let { onclose = null } = $props();

	let method = $state('code');
	let email = $state('');
	let code = $state('');
	let sent = $state(false);

	const auth = $derived(trackerState.auth);
	const methods = [
		{ value: 'code', label: 'По коду' },
		{ value: 'email', label: 'По почте' }
	];

	function sendCode() {
		const res = trackerState.requestCode(email);
		if (!res.ok) {
			toastState.push(res.error, 'warn');
			return;
		}
		sent = true;
		toastState.push('Код отправлен — введите 4–6 цифр', 'ok');
	}

	function submit() {
		const res = trackerState.signIn({ method, email, code });
		if (!res.ok) {
			toastState.push(res.error, 'warn');
			return;
		}
		toastState.push('Вход выполнен', 'ok');
		close();
	}

	function close() {
		onclose?.();
		uiState.close();
	}
</script>

<UiModal open={true} title="Вход" description="Синхронизация между устройствами и родственниками — на подходе" onclose={close}>
	{#if auth.status === 'signed'}
		<div class="signed">
			<UiIcon name="check" size={22} />
			<div>
				<strong>Вы вошли</strong>
				<p class="muted">{auth.email || 'аккаунт'}</p>
			</div>
		</div>
		<p class="hint">
			Данные пока хранятся только на этом устройстве. Удалённая база и обмен с родственниками
			появятся, когда подключим Supabase.
		</p>
	{:else}
		<UiSegmented options={methods} bind:value={method} ariaLabel="Способ входа" />

		<div class="gap"></div>

		{#if method === 'code'}
			<UiField
				label="Почта"
				type="email"
				bind:value={email}
				placeholder="you@example.com"
				inputmode="email"
				autocomplete="email"
			/>
			{#if !sent}
				<UiButton variant="soft" icon="bell" block onclick={sendCode}>Получить код</UiButton>
			{:else}
				<UiField
					label="Код из письма"
					bind:value={code}
					placeholder="0000"
					maxlength={6}
					inputmode="numeric"
					autocomplete="one-time-code"
				/>
				<button class="link" onclick={() => (sent = false)}>Изменить почту</button>
			{/if}
		{:else}
			<UiField
				label="Почта"
				type="email"
				bind:value={email}
				placeholder="you@example.com"
				inputmode="email"
				autocomplete="email"
				hint="Придёт письмо со ссылкой для входа"
			/>
		{/if}

		<p class="hint">
			<UiIcon name="shield" size={13} />
			Проверка кода появится вместе с сервером. Сейчас вход только помечает устройство.
		</p>
	{/if}

	{#snippet footer()}
		<UiButton variant="ghost" onclick={close}>Отмена</UiButton>
		{#if auth.status === 'signed'}
			<UiButton
				variant="danger"
				icon="x"
				onclick={() => {
					trackerState.signOut();
					toastState.push('Вы вышли', 'info');
					close();
				}}>Выйти</UiButton
			>
		{:else}
			<UiButton variant="primary" icon="check" onclick={submit}>Войти</UiButton>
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
</style>
