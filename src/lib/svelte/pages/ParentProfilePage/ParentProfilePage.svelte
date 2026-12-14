<script>
	/**
	 * ParentProfilePage — личная страница владельца устройства.
	 *
	 * Открывается из шапки экрана родителя: клик по аватарке или имени. Раньше профиль жил
	 * только в поповере, и единственное, что там можно было, — переключиться на другого
	 * взрослого. Взрослый теперь один, переключаться не на кого, зато про него есть что показать:
	 * кто ведёт записи и каким детям.
	 *
	 * Страница ничего не создаёт и не удаляет. «Изменить профиль» открывает ту же модалку
	 * ParentEditModal, что была в поповере, — одна форма на все входы. Дети открываются
	 * на редактирование: то же действие, что в меню детской шапки.
	 *
	 * Сюда же придёт шаринг ведения ребёнка ссылкой или QR-кодом — поэтому дети собраны
	 * списком, а не строкой с количеством.
	 */
	import { base } from '$app/paths';
	import { goto } from '$app/navigation';
	import AppHeader from '$lib/svelte/features/AppHeader/index.js';
	import UiAvatar from '$lib/svelte/ui/UiAvatar/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiSection from '$lib/svelte/ui/UiSection/index.js';
	import { trackerState, uiState } from '$lib/svelte/state/index.js';
	import { ageLabel } from '$lib/js/Format/index.js';

	const parent = $derived(trackerState.parent);
	const kids = $derived(trackerState.children);
</script>

<AppHeader title="Профиль" back={() => goto(`${base}/parent/`)} />

<div class="page-enter">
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

	<UiSection title="Дети" meta={kids.length > 1 ? `${kids.length}` : ''}>
		<div class="kids">
			{#each kids as kid (kid.id)}
				<button class="kid" onclick={() => uiState.openChild(kid.id)}>
					<UiAvatar avatar={kid.avatar} size={40} icon="baby" tone="accent" />
					<span class="kid-txt">
						<strong>{kid.name}</strong>
						<span class="muted">Возраст: {ageLabel(kid.birthDate)}</span>
					</span>
					<span class="kid-go" aria-hidden="true"><UiIcon name="chevron" size={16} /></span>
				</button>
			{/each}
		</div>
	</UiSection>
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

	/* Строки детей: те же строки-кнопки, что в настройках, только без боковых полей —
	   их уже дал UiSection, и второй отступ сдвинул бы текст относительно названия блока */
	.kids {
		display: flex;
		flex-direction: column;
	}
	.kid {
		display: flex;
		align-items: center;
		gap: var(--sp-5);
		width: 100%;
		padding: var(--sp-4) 0;
		background: transparent;
		border: none;
		border-bottom: 1px solid var(--border);
		color: var(--text);
		text-align: left;
		cursor: pointer;
	}
	.kid:last-child {
		border-bottom: none;
	}
	.kid:active {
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
</style>
