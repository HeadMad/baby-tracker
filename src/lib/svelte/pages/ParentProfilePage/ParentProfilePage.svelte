<script>
	/**
	 * ParentProfilePage — личная страница владельца устройства.
	 *
	 * Открывается из шапки экрана родителя: клик по аватарке или имени. Без входа
	 * показывает предложение авторизоваться (вход/регистрация открывает AuthModal).
	 * После входа: профиль, привязанные способы входа, список детей с кнопкой
	 * «Поделиться ребёнком» (ссылка-приглашение).
	 */
	import { base } from '$app/paths';
	import { goto } from '$app/navigation';
	import AppHeader from '$lib/svelte/features/AppHeader/index.js';
	import UiAvatar from '$lib/svelte/ui/UiAvatar/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiSection from '$lib/svelte/ui/UiSection/index.js';
	import { trackerState, uiState, authState } from '$lib/svelte/state/index.js';
	import { ageLabel } from '$lib/js/Format/index.js';

	const parent = $derived(trackerState.parent);
	const kids = $derived(trackerState.children);
	const auth = authState;

	const METHOD_LABELS = { email: 'почта', google: 'Google', telegram: 'Telegram' };
	const methodsText = $derived(
		auth.methods.map((m) => METHOD_LABELS[m] || m).join(' · ')
	);
</script>

<AppHeader title="Профиль" back={() => goto(`${base}/parent/`)} />

<div class="page-enter">
	{#if !auth.ready}
		<section class="gate">
			<div class="gate-icon"><UiIcon name="shield" size={26} /></div>
			<h2>Профиль родителя</h2>
			<p class="muted">Проверяем вход…</p>
		</section>
	{:else if !auth.user}
		<section class="gate">
			<div class="gate-icon"><UiIcon name="shield" size={26} /></div>
			<h2>Профиль родителя</h2>
			<p class="muted">
				Войдите или создайте аккаунт — тогда профиль, дети и доступ для второго родителя
				будут привязаны к вам. Записи на этом устройстве останутся на месте.
			</p>
			{#if !auth.configured}
				<p class="gate-hint">Вход пока не настроен — проверьте переменные Supabase при сборке.</p>
			{:else}
				<UiButton variant="primary" icon="shield" block onclick={() => uiState.openAuth()}>
					Войти или создать аккаунт
				</UiButton>
				<p class="gate-hint">
					Один аккаунт для почты, Telegram и Google. Можно продолжить без входа — тогда
					записи хранятся только на устройстве.
				</p>
				<UiButton variant="ghost" block onclick={() => goto(`${base}/parent/`)}>
					Продолжить без входа
				</UiButton>
			{/if}
		</section>
	{:else}
		<!-- Кто ведёт записи: аватарка крупно, потому что это единственное место, где её видно больше 44px -->
		<section class="hero">
			<UiAvatar avatar={parent?.avatar} size={88} icon="mom" tone="mint" />
			<div class="hero-txt">
				<h2>{parent?.name || 'Родитель'}</h2>
				{#if parent?.status}<span class="muted">{parent.status}</span>{/if}
			</div>
			<UiButton variant="soft" icon="edit" block onclick={() => uiState.openParent()}>
				Изменить профиль
			</UiButton>
		</section>

		<UiSection title="Аккаунт">
			<div class="account-row">
				<span class="dot on"></span>
				<div class="account-txt">
					<strong>{auth.telegramOnly ? 'Вход через Telegram' : auth.email || 'Аккаунт'}</strong>
					<p class="muted">{methodsText || 'вход выполнен'}</p>
				</div>
			</div>
			<UiButton variant="soft" icon="shield" block onclick={() => uiState.openAuth()}>
				Управление аккаунтом
			</UiButton>
		</UiSection>

		<UiSection title="Дети" meta={kids.length > 1 ? `${kids.length}` : ''}>
			<div class="kids">
				{#each kids as kid (kid.id)}
					<div class="kid">
						<button class="kid-main" onclick={() => uiState.openChild(kid.id)}>
							<UiAvatar avatar={kid.avatar} size={40} icon="baby" tone="accent" />
							<span class="kid-txt">
								<strong>{kid.name}</strong>
								<span class="muted">Возраст: {ageLabel(kid.birthDate)}</span>
							</span>
							<span class="kid-go" aria-hidden="true"><UiIcon name="chevron" size={16} /></span>
						</button>
						<button
							class="kid-share"
							onclick={() => uiState.openShare(kid.id)}
							aria-label={`Поделиться ребёнком: ${kid.name}`}
							title="Поделиться ребёнком"
						>
							<UiIcon name="share" size={18} />
						</button>
					</div>
				{/each}
			</div>
			<p class="muted kids-hint">
				Кнопка «поделиться» создаёт ссылку-приглашение на профиль и записи ребёнка.
			</p>
		</UiSection>
	{/if}
</div>

<style>
	.page-enter {
		display: flex;
		flex-direction: column;
		gap: var(--sp-16);
		padding-bottom: var(--sp-16);
	}

	/* Карточка на --card, как у UiSection: страница лежит на --bg, третий уровень фона не нужен */
	.hero {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--sp-5);
		background: var(--card);
		border-radius: var(--r-lg);
		padding: var(--sp-8) var(--sp-6) var(--sp-6);
		text-align: center;
	}
	.hero-txt {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}
	h2 {
		margin: 0;
		font-size: var(--fs-xl);
		line-height: 1.2;
		overflow-wrap: anywhere;
	}
	.hero-txt .muted {
		font-size: var(--fs-sm);
	}

	.gate {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--sp-5);
		background: var(--card);
		border-radius: var(--r-lg);
		padding: var(--sp-10) var(--sp-6);
		text-align: center;
	}
	.gate-icon {
		width: 64px;
		height: 64px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--card2);
		color: var(--accent);
	}
	.gate .muted {
		margin: 0;
		max-width: 36ch;
		line-height: 1.5;
	}
	.gate-hint {
		margin: 0;
		max-width: 34ch;
		font-size: var(--fs-sm);
		color: var(--dim);
		line-height: 1.45;
	}

	.account-row {
		display: flex;
		align-items: center;
		gap: var(--sp-5);
		padding-bottom: var(--sp-4);
		margin-bottom: var(--sp-4);
		border-bottom: 1px solid var(--border);
	}
	.account-txt {
		min-width: 0;
	}
	.account-txt strong {
		display: block;
		font-size: var(--fs-md);
		overflow-wrap: anywhere;
	}
	.account-txt .muted {
		margin: 0;
		font-size: var(--fs-sm);
	}
	.dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--dim);
		flex-shrink: 0;
	}
	.dot.on {
		background: var(--mint);
	}

	.kids {
		display: flex;
		flex-direction: column;
	}
	.kid {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		border-bottom: 1px solid var(--border);
	}
	.kid:last-child {
		border-bottom: none;
	}
	.kid-main {
		display: flex;
		align-items: center;
		gap: var(--sp-5);
		flex: 1;
		min-width: 0;
		padding: var(--sp-4) 0;
		background: transparent;
		border: none;
		color: var(--text);
		text-align: left;
		cursor: pointer;
	}
	.kid-main:active {
		background: var(--card2);
	}
	.kid-txt {
		display: flex;
		flex-direction: column;
		gap: 1px;
		min-width: 0;
		flex: 1;
	}
	.kid-txt strong {
		font-size: var(--fs-md);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.kid-txt .muted {
		font-size: var(--fs-sm);
	}
	/* Приглушаем только шеврон: UiAvatar рисует svg-заглушку, когда картинки нет,
	   и общее правило по .kid погасило бы её вместе с иконкой перехода */
	.kid-go {
		display: flex;
		color: var(--dim);
		flex-shrink: 0;
	}
	.kid-share {
		width: 40px;
		height: 40px;
		display: grid;
		place-items: center;
		border-radius: 50%;
		border: none;
		background: var(--card2);
		color: var(--dim);
		cursor: pointer;
		flex-shrink: 0;
	}
	.kid-share:active {
		color: var(--accent);
	}
	.kids-hint {
		margin: var(--sp-4) 0 0;
		font-size: var(--fs-sm);
		line-height: 1.45;
	}
</style>
