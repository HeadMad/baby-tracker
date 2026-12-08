<script>
	/**
	 * AppHeader — единственная шапка приложения.
	 *
	 * Одинаковая у детей и у родителей: отличие только в том, чей профиль слева
	 * и какой список открывает поповер. Слева — аватарка и имя (без стрелки:
	 * она намекала на переход, а перехода нет), справа — колокольчик уведомлений
	 * и, если в настройках включены общие модули, «три точки» с их меню.
	 *
	 * Колокольчик — не модуль: уведомления есть всегда. Модули (например, белый шум)
	 * живут в меню из трёх точек и открываются шторкой снизу.
	 */
	import UiAvatar from '$lib/svelte/ui/UiAvatar/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiMenu from '$lib/svelte/ui/UiMenu/index.js';
	import BellMenu from '../BellMenu/index.js';
	import HeaderModules from '../HeaderModules/index.js';
	import { trackerState, uiState } from '$lib/svelte/state/index.js';
	import { ageLabel } from '$lib/js/Format/index.js';

	/** 'child' — экран детей, 'parent' — экран родителей. Всё остальное одинаково */
	let { scope = 'child' } = $props();

	const child = $derived(trackerState.activeChild);
	const parent = $derived(trackerState.activeParent);

	const person = $derived(scope === 'child' ? child : parent);
	const name = $derived(person?.name || (scope === 'child' ? 'Малыш' : 'Родитель'));
	const subtitle = $derived(
		scope === 'child' ? `Возраст: ${ageLabel(child?.birthDate)}` : parent?.status || ''
	);
	const icon = $derived(scope === 'child' ? 'baby' : 'mom');
	const tone = $derived(scope === 'child' ? 'accent' : 'mint');

	let open = $state(false);

	const items = $derived(
		scope === 'child'
			? [
					...trackerState.children
						.filter((k) => k.id !== child?.id)
						.map((k) => ({
							label: k.name,
							meta: 'переключить',
							icon: 'baby',
							onclick: () => trackerState.setActiveChild(k.id)
						})),
					...(trackerState.children.length > 1 ? [{ separator: true }] : []),
					{
						label: 'Редактировать',
						icon: 'edit',
						onclick: () => uiState.openChild(child?.id)
					},
					{ label: 'Добавить ребёнка', icon: 'plus', onclick: () => uiState.openChild(null) }
				]
			: [
					...trackerState.parents
						.filter((p) => p.id !== parent?.id)
						.map((p) => ({
							label: p.name,
							meta: p.status || 'переключить',
							icon: 'mom',
							onclick: () => trackerState.setActiveParent(p.id)
						})),
					...(trackerState.parents.length > 1 ? [{ separator: true }] : []),
					{
						label: 'Редактировать',
						icon: 'edit',
						onclick: () => uiState.openParent(parent?.id)
					},
					{ label: 'Добавить родителя', icon: 'plus', onclick: () => uiState.openParent(null) },
					{ separator: true },
					trackerState.auth.status === 'signed'
						? { label: 'Выйти', icon: 'x', onclick: () => trackerState.signOut() }
						: { label: 'Войти', icon: 'shield', onclick: () => uiState.openAuth() }
				]
	);
</script>

<header class="app-header">
	<div class="header-row">
		<UiMenu bind:open {items}>
			{#snippet trigger({ toggle })}
				<button class="header-id" onclick={toggle} aria-haspopup="menu" aria-expanded={open}>
					<UiAvatar avatar={person?.avatar} size={44} {icon} {tone} />
					<span class="header-txt">
						<h1>{name}</h1>
						{#if subtitle}<span class="muted">{subtitle}</span>{/if}
					</span>
				</button>
			{/snippet}
		</UiMenu>

		<div class="header-actions">
			<BellMenu />
			<HeaderModules />
		</div>
	</div>
</header>

<style>
	.app-header {
		padding: var(--sp-6) var(--sp-7) var(--sp-2);
	}
	.header-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--sp-4);
	}
	.header-id {
		display: flex;
		align-items: center;
		gap: var(--sp-5);
		min-width: 0;
		background: transparent;
		border: none;
		padding: 0;
		color: var(--text);
		text-align: left;
		cursor: pointer;
	}
	.header-txt {
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 1px;
	}
	h1 {
		font-size: var(--fs-lg);
		font-weight: 700;
		line-height: 1.2;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.header-txt .muted {
		font-size: var(--fs-sm);
	}
	.header-actions {
		display: flex;
		gap: var(--sp-3);
		flex-shrink: 0;
	}
</style>
