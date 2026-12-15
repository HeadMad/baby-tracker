<script>
	/**
	 * UiCard — карточка модуля.
	 *
	 * Свёртываются только модули: у них есть id, и они бывают длинными. Сервисные блоки
	 * дневника и настроек (профили, синхронизация, данные, лента дня, отчёт) приходят без
	 * cardId и стрелки не получают — прятать за сворачиванием кнопку «Войти» или отчёт для
	 * педиатра незачем, это инструменты, а не лента записей.
	 *
	 * Шапка: слева название и сразу за ним — стрелка сворачивания; справа — счётчики
	 * страницы (aside) и функциональные иконки модуля. Сейчас функция одна — «?»:
	 * модалка с описанием модуля и подсказками.
	 *
	 * Подсказки живут только в модалке «?»: внизу блока их нет ни в каком виде — она и есть
	 * единственный вход в описание модуля. `info.tips` нужны только ей.
	 *
	 * Стрелка прячет тело через hidden, а не через `{#if}`: свёрнутая карточка сохраняет
	 * состояние формы — набранный объём бутылочки и выбранный сегмент не теряются.
	 *
	 * Свёрнутость запоминается в js/Fold по id модуля: обновил страницу — карточки
	 * остались там же, где их оставили. Перетаскивание порядок меняет, id — нет.
	 */
	import UiIcon from '../UiIcon/index.js';
	import UiModal from '../UiModal/index.js';
	import { isFolded, setFolded } from '$lib/js/Fold/index.js';

	let {
		title = '',
		icon = '',
		flush = false,
		/* Сцена на всю карточку: тело без полей, чтобы картинка доходила до краёв блока */
		bleed = false,
		class: className = '',
		collapsible = false,
		cardId = '',
		stickyHead = false,
		/** { about: string, tips: string[] } — из js/Modules.moduleInfo(type) */
		info = null,
		/*
		 * Содержимое заголовка вместо текста из `title`. Нужен карточкам, у которых заголовок
		 * сам является индикатором состояния («Спит» / «Бодрствует» в «Сне»): имя модуля
		 * при этом остаётся в `title` — для aria-label стрелки и заголовка модалки «?».
		 */
		head,
		children,
		aside
	} = $props();

	/* Без id сворачивать нечего: карточка не сможет вспомнить, что была свёрнута */
	const foldable = $derived(collapsible && !!cardId);

	/* Свёрнутость читается один раз при монтировании, а не в $derived: localStorage —
	   не реактивное состояние, и чтение на каждый рендер сбивало бы клик по стрелке.
	   Функция, а не выражение: иначе сборка предупредит, что пропс прочитан мимо
	   реактивности. */
	function initialFold() {
		return collapsible && cardId ? isFolded(cardId) : false;
	}

	let collapsed = $state(initialFold());

	function toggleFold() {
		collapsed = !collapsed;
		setFolded(cardId, collapsed);
	}

	const hasInfo = $derived(!!info && (!!info.about || !!info.tips?.length));

	let infoOpen = $state(false);

	/* Модалка — единственное место подсказок: в теле блока их нет */
	function openInfo(e) {
		e?.stopPropagation();
		infoOpen = true;
	}
</script>

<section class="card {flush ? 'card-flush' : ''} {bleed ? 'card-bleed' : ''} {className}" class:collapsed>
	<div class="card-head" class:stick-head={stickyHead}>
		<div class="head-left">
			{#if foldable}
				<!-- Заголовок вместе со стрелкой — одна кнопка: тап по названию складывает блок,
				     клавиатура работает по-настоящему, без role и tabindex на div -->
				<button
					class="head-toggle"
					onclick={toggleFold}
					aria-expanded={!collapsed}
					/* С содержимым заголовка aria-label не ставим: она перекрыла бы то, что там написано
					   (у «Сна» там состояние), а сворачивание читается по aria-expanded */
					aria-label={head ? undefined : collapsed ? `Развернуть ${title}` : `Свернуть ${title}`}
					title={collapsed ? 'Развернуть блок' : 'Свернуть блок'}
					type="button"
				>
					<h2>
						{#if icon}<UiIcon name={icon} />{/if}
						<span class="head-title">
							{#if head}{@render head({ collapsed })}{:else}{title}{/if}
						</span>
					</h2>
					<span class="fold" aria-hidden="true"><UiIcon name="chevronDown" size={18} /></span>
				</button>
			{:else}
				<h2>
					{#if icon}<UiIcon name={icon} />{/if}
					<span class="head-title">
						{#if head}{@render head({ collapsed })}{:else}{title}{/if}
					</span>
				</h2>
			{/if}
		</div>
		<div class="head-right">
			<!-- Свёрнутость нужна содержимому шапки: в свёрнутом виде там показывают то, что иначе спрятано в теле -->
			{#if aside}{@render aside({ collapsed })}{/if}
			{#if hasInfo}
				<button
					class="head-btn"
					type="button"
					onclick={openInfo}
					aria-label="О модуле и подсказки"
					title="О модуле и подсказки"
				>
					<UiIcon name="help" size={18} />
				</button>
			{/if}
		</div>
	</div>
	<div
		class="card-body"
		class:body-bleed={bleed}
		class:body-off={bleed && collapsed}
		hidden={collapsed && !bleed}
	>
		{@render children()}
	</div>
</section>

{#if hasInfo}
	<UiModal bind:open={infoOpen} title={title} description={info.about}>
		{#if info.tips?.length}
			<ul class="tips">
				{#each info.tips as tip, i (i)}
					<li>
						<UiIcon name="help" size={16} />
						<span>{tip}</span>
					</li>
				{/each}
			</ul>
		{/if}
	</UiModal>
{/if}

<style>
	.head-left {
		display: flex;
		align-items: center;
		gap: var(--sp-2);
		min-width: 0;
	}
	/* Заголовок ужимается многоточием: длинное своё название не должно выдавливать иконки */
	.head-title {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.head-right {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		flex-shrink: 0;
	}
	/* Кнопка-заголовок: название и стрелка в одной тач-цели, полей не добавляет */
	.head-toggle {
		display: flex;
		align-items: center;
		gap: var(--sp-2);
		min-width: 0;
		padding: 0;
		border: none;
		background: transparent;
		font: inherit;
		color: inherit;
		text-align: left;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
	}
	.head-toggle h2 {
		min-width: 0;
	}
	/* Стрелка стоит вплотную к названию, но с собственной тач-целью 32px */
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
		flex-shrink: 0;
		/* развёрнуто — стрелка смотрит вверх: клик свернёт блок */
		transform: rotate(180deg);
		transition:
			transform var(--dur-base) var(--ease),
			background var(--dur-fast) ease;
	}
	.collapsed .fold {
		transform: none;
	}
	.head-toggle:active .fold,
	.head-btn:active {
		background: var(--card2);
	}
	/* Функциональные иконки шапки: тот же размер, что у стрелки */
	.head-btn {
		width: 32px;
		height: 32px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: transparent;
		border: none;
		color: var(--dim);
		cursor: pointer;
		flex-shrink: 0;
	}
	.head-btn:hover {
		color: var(--text);
	}
	/* у свёрнутой карточки шапка последняя — нижний отступ не нужен */
	.collapsed .card-head {
		margin-bottom: 0;
	}
	/* Сцена на всю карточку: полей у тела нет, а картинка тянется по самой карточке, поэтому
	   доходит и до шапки. Шапка лежит выше сцены, иначе она уехала бы под звёзды. */
	.card-bleed {
		position: relative;
		padding: 0;
		overflow: hidden;
		/* Высота шапки нужна сцене: её верхний отступ — ровно под шапку */
		--bleed-head-h: 56px;
		/* Сколько карточка держит под сцену в развёрнутом виде: нижняя строка (крупный таймер с подписью
		   и тач-цель кнопки 48px) плюс небольшой воздух под светило, которое живёт сразу под шапкой.
		   Ровно столько, чтобы строка не наезжала на луну: выше — пустое небо, ниже — обрез. */
		--bleed-body-h: 110px;
	}
	.card-bleed .card-head {
		position: relative;
		z-index: 2;
		min-height: var(--bleed-head-h);
		padding: var(--sp-6) var(--sp-8);
		margin-bottom: 0;
	}
	/* Свёрнутый блок — это только шапка: тело схлопывается в ноль, сцена гаснет вместе с ним */
	.card-body.body-bleed {
		/* Без static сцена цепляется за тело нулевой высоты, а не за карточку */
		position: static;
		height: var(--bleed-body-h);
		opacity: 1;
		transition:
			height var(--dur-base) var(--ease),
			opacity var(--dur-base) var(--ease);
	}
	.card-body.body-bleed.body-off {
		height: 0;
		opacity: 0;
		pointer-events: none;
	}
	.tips {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--sp-5);
	}
	.tips li {
		display: flex;
		align-items: flex-start;
		gap: var(--sp-4);
		font-size: var(--fs-md);
		line-height: 1.45;
	}
	.tips :global(svg) {
		color: var(--dim);
		flex-shrink: 0;
		margin-top: 2px;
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
