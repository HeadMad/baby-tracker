<script>
	/**
	 * AppHeader — единственная шапка приложения, одна на все страницы.
	 *
	 * Устроена одинаково везде: слева — то, что обозначает страницу (профиль ребёнка/родителя
	 * или её заголовок), справа — действие страницы, если оно есть, и всегда
	 * инструменты — белый шум и колокольчик. Меню «три точки» нет: всё, что в нём было,
	 * стало либо инструментом — такой же круглой кнопкой, либо карточкой на странице.
	 * Инструмент можно выключить свитчером на экране настроек — тогда его кнопки здесь нет.
	 *
	 * Отступы не свои: шапка лежит внутри `.app-main`, поэтому поля от краёв окна у неё те же,
	 * что у карточек под ней. Свой вклад — только зазор до контента (`--sp-6`), тоже одинаковый.
	 *
	 * Два вида левой части:
	 *   • профиль (scope) — аватарка и имя. У детей клик открывает переключение профилей,
	 *     у родителя — ведёт на `/parent/profile/`: взрослый в приложении один;
	 *   • заголовок (title) — у страниц без профиля: «Дневник», «Настройки».
	 */
	import UiAvatar from '$lib/svelte/ui/UiAvatar/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiMenu from '$lib/svelte/ui/UiMenu/index.js';
	import BellMenu from '../BellMenu/index.js';
	import NoiseMenu from '../NoiseMenu/index.js';
	import { base } from '$app/paths';
	import { trackerState, uiState, authState } from '$lib/svelte/state/index.js';
	import { ageLabel } from '$lib/js/Format/index.js';

	/**
	 * scope — чей профиль слева ('child' | 'parent'); title — заголовок страницы вместо профиля;
	 * subtitle — вторая строка; action — { icon, label, onclick } — кнопка слева от инструментов;
	 * back — возврат на предыдущий экран: слева от заголовка появляется круглая стрелка (подстраницы настроек).
	 */
	let { scope = 'child', title = '', subtitle = '', action = null, back = null } = $props();

	/* Инструменты верхней части: ключ из js/Tools → кнопка. Порядок берём из настроек,
	   он один для всех страниц: шапка тоже одна */
	const TOOL_VIEWS = { noise: NoiseMenu, bell: BellMenu };
	/* Порядок минус выключенные: свитчер на экране настроек убирает кнопку из шапки совсем */
	const tools = $derived(trackerState.toolsOn);

	const child = $derived(trackerState.activeChild);
	const parent = $derived(trackerState.parent);

	const person = $derived(scope === 'child' ? child : parent);
	const name = $derived(person?.name || (scope === 'child' ? 'Малыш' : 'Родитель'));
	const line = $derived(
		scope === 'child'
			? `Возраст: ${ageLabel(child?.birthDate)}`
			: authState.user
				? parent?.status || ''
				: 'Войти в аккаунт'
	);
	const icon = $derived(scope === 'child' ? 'baby' : 'mom');
	const tone = $derived(scope === 'child' ? 'accent' : 'mint');

	let open = $state(false);

/* Меню есть только у детей: их несколько, и переключаться есть на кого.
   У родителя профиль один: клик по аватарке или имени ведёт на его страницу */
	const items = $derived([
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
	]);
</script>

<header class="app-header">
	<div class="head-left">
		{#if back}
			<button class="icon-btn back-btn" onclick={back} aria-label="Назад" title="Назад">
				<UiIcon name="chevron" size={20} />
			</button>
		{/if}

		{#if title}
			<div class="head-txt">
				<h1>{title}</h1>
				{#if subtitle}<span class="muted">{subtitle}</span>{/if}
			</div>
		{:else if scope === 'parent'}
			<!-- Родитель один: переключаться не на кого, поэтому вместо меню — ссылка на его страницу -->
			<a class="head-id" href={`${base}/parent/profile/`} aria-label="Профиль родителя">
				<UiAvatar avatar={person?.avatar} size={44} {icon} {tone} />
				<span class="head-txt">
					<h1>{name}</h1>
					{#if line}<span class="muted">{line}</span>{/if}
				</span>
				<span class="head-go" aria-hidden="true"><UiIcon name="chevron" size={16} /></span>
			</a>
		{:else}
			<UiMenu bind:open {items}>
				{#snippet trigger({ toggle })}
					<button class="head-id" onclick={toggle} aria-haspopup="menu" aria-expanded={open}>
						<UiAvatar avatar={person?.avatar} size={44} {icon} {tone} />
						<span class="head-txt">
							<h1>{name}</h1>
							{#if line}<span class="muted">{line}</span>{/if}
						</span>
					</button>
				{/snippet}
			</UiMenu>
		{/if}
	</div>

	<div class="head-actions">
		{#if action}
			<button
				class="icon-btn"
				onclick={action.onclick}
				aria-label={action.label}
				title={action.label}
			>
				<UiIcon name={action.icon} size={20} />
			</button>
		{/if}
		{#each tools as key (key)}
			{@const Tool = TOOL_VIEWS[key]}
			{#if Tool}<Tool />{/if}
		{/each}
	</div>
</header>

<style>
	/* Полей по краям нет: их даёт .app-main, иначе шапка съезжала вправо относительно карточек */
	.app-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--sp-4);
		margin-bottom: var(--sp-6);
	}
	.head-left {
		display: flex;
		align-items: center;
		gap: var(--sp-4);
		min-width: 0;
	}
	/* Стрелка назад — та же круглая кнопка, что и инструменты, только шеврон смотрит влево */
	.back-btn {
		width: 36px;
		height: 36px;
	}
	.back-btn :global(svg) {
		transform: rotate(180deg);
	}
	.head-id {
		display: flex;
		align-items: center;
		gap: var(--sp-5);
		min-width: 0;
		background: transparent;
		border: none;
		padding: 0;
		color: var(--text);
		text-align: left;
		text-decoration: none;
		cursor: pointer;
	}
	/* Шеврон у родителя: единственный намёк, что имя — переход, а не меню */
	.head-go {
		display: flex;
		color: var(--dim);
		flex-shrink: 0;
	}
	.head-txt {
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
	.head-txt .muted {
		font-size: var(--fs-sm);
	}
	.head-actions {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		flex-shrink: 0;
	}
</style>
