<script>
	/**
	 * UiCard — карточка модуля.
	 *
	 * Сворачиваются только модули: у них есть id, и они бывают длинными. Сервисные
	 * блоки дневника и настроек (профили, синхронизация, данные, лента дня, отчёт)
	 * приходят без cardId и стрелки не получают — прятать за сворачиванием кнопку
	 * «Войти» или отчёт для педиатра незачем, это инструменты, а не лента записей.
	 *
	 * Стрелка в правом углу шапки прячет тело через hidden, а не через `{#if}`:
	 * свёрнутая карточка сохраняет состояние формы — набранный объём бутылочки
	 * и выбранный сегмент не теряются.
	 *
	 * Свёрнутость запоминается в js/Fold по id модуля: обновил страницу — карточки
	 * остались там же, где их оставили. Перетаскивание порядок меняет, id — нет.
	 *
	 * Настроек в шапке больше нет: они живут в одном месте — на экране настроек,
	 * где виден весь список модулей, их порядок и включённость.
	 */
	import UiIcon from '../UiIcon/index.js';
	import { isFolded, setFolded } from '$lib/js/Fold/index.js';

	let {
		title = '',
		icon = '',
		flush = false,
		class: className = '',
		collapsible = false,
		cardId = '',
		stickyHead = false,
		children,
		aside
	} = $props();

	/* Без id сворачивать нечего: карточка не сможет вспомнить, что была свёрнута */
	const foldable = $derived(collapsible && !!cardId);

	/* Свёрнутость читается один раз при монтировании: дальше источник правды —
	   клик. Функция, а не выражение в теле, иначе svelte-check справедливо
	   предупредит, что пропс прочитан мимо реактивности. */
	function initialFold() {
		return collapsible && cardId ? isFolded(cardId) : false;
	}

	let collapsed = $state(initialFold());

	function toggleFold() {
		collapsed = !collapsed;
		setFolded(cardId, collapsed);
	}
</script>

<section class="card {flush ? 'card-flush' : ''} {className}" class:collapsed>
	<div
	class="card-head"
	class:stick-head={stickyHead}
	role={foldable ? 'button' : undefined} tabindex={foldable ? 0 : undefined} onclick={foldable ? toggleFold : undefined} onkeydown={foldable ? (e => e.key === 'Enter' && toggleFold()) : undefined} style={foldable ? 'cursor: pointer;' : ''}>
		<h2>
			{#if icon}<UiIcon name={icon} />{/if}
			{title}
		</h2>
		<div class="head-right">
			{#if aside}{@render aside()}{/if}
			{#if foldable}
				<button
					class="fold"
					onclick={(e) => { e.stopPropagation(); toggleFold(); }}
					aria-expanded={!collapsed}
					aria-label={collapsed ? 'Развернуть блок' : 'Свернуть блок'}
					title={collapsed ? 'Развернуть блок' : 'Свернуть блок'}
					type="button"
				>
					<UiIcon name="chevronDown" size={18} />
				</button>
			{/if}
		</div>
	</div>
	<div class="card-body" hidden={collapsed}>
		{@render children()}
	</div>
</section>

<style>
	.head-right {
		display: flex;
		align-items: center;
		gap: var(--sp-4);
		flex-shrink: 0;
	}
	.fold {
		width: 32px;
		height: 32px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: transparent;
		border: none;
		color: var(--dim);
		cursor: pointer;
		/* развёрнуто — стрелка смотрит вверх: клик свернёт блок */
		transform: rotate(180deg);
		transition:
			transform var(--dur-base) var(--ease),
			background var(--dur-fast) ease;
	}
	.collapsed .fold {
		transform: none;
	}
	.fold:active {
		background: var(--card2);
	}
	/* у свёрнутой карточки шапка последняя — нижний отступ не нужен */
	.collapsed .card-head {
		margin-bottom: 0;
	}
	/* Липкая шапка включается точечно, там где список длинный (режим выделения в дневнике).
	   Верхний padding гасит margin-top: блок вырастает в отступ карточки, поэтому её
	   геометрия не меняется, а строки уходят под фон шапки, а не проскакивают над ней */
	.card-head.stick-head {
		position: sticky;
		top: var(--safe-top);
		z-index: 6;
		background: var(--card);
		padding-top: var(--sp-8);
		margin-top: calc(-1 * var(--sp-8));
	}
</style>
