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
	 * Подсказки: раньше они жили сносками внизу каждого блока. Теперь их место — модалка,
	 * а сноска внизу блока остаётся только для первого знакомства и потом исчезает
	 * навсегда (память в js/Hints по id модуля).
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
	import { isHintSeen, markHintSeen } from '$lib/js/Hints/index.js';

	let {
		title = '',
		icon = '',
		flush = false,
		class: className = '',
		collapsible = false,
		cardId = '',
		stickyHead = false,
		/** { about: string, tips: string[] } — из js/Modules.moduleInfo(type) */
		info = null,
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
		/* Первое сворачивание — знакомство состоялось: сноска больше не нужна */
		if (cardId) dismissTip();
	}

	const hasInfo = $derived(!!info && (!!info.about || !!info.tips?.length));

	/* Память сносок — по типу модуля (info.type), а не по id экземпляра: id появляется в раскладке
	   и меняется до первого сохранения базы, из-за чего сноска возвращалась бы после каждого перезахода */
	function hintKey() {
		return info?.type || cardId;
	}

	/* Сноска внизу блока: только для первого знакомства. Прячем, как только её закрыли,
	   открыли модалку или свернули блок — второй раз подсказки в теле не появляются */
	function initialTip() {
		return !!hintKey() && !isHintSeen(hintKey());
	}
	let tipVisible = $state(initialTip());
	const showTip = $derived(hasInfo && tipVisible && !collapsed);

	let infoOpen = $state(false);

	function dismissTip() {
		tipVisible = false;
		if (hintKey()) markHintSeen(hintKey());
	}

	/* Модалка — это и есть «все подсказки»: после неё сноска больше не нужна */
	function openInfo(e) {
		e?.stopPropagation();
		infoOpen = true;
		dismissTip();
	}
</script>

<section class="card {flush ? 'card-flush' : ''} {className}" class:collapsed>
	<div class="card-head" class:stick-head={stickyHead}>
		<div class="head-left">
			{#if foldable}
				<!-- Заголовок вместе со стрелкой — одна кнопка: тап по названию складывает блок,
				     клавиатура работает по-настоящему, без role и tabindex на div -->
				<button
					class="head-toggle"
					onclick={toggleFold}
					aria-expanded={!collapsed}
					aria-label={collapsed ? `Развернуть ${title}` : `Свернуть ${title}`}
					title={collapsed ? 'Развернуть блок' : 'Свернуть блок'}
					type="button"
				>
					<h2>
						{#if icon}<UiIcon name={icon} />{/if}
						<span class="head-title">{title}</span>
					</h2>
					<span class="fold" aria-hidden="true"><UiIcon name="chevronDown" size={18} /></span>
				</button>
			{:else}
				<h2>
					{#if icon}<UiIcon name={icon} />{/if}
					<span class="head-title">{title}</span>
				</h2>
			{/if}
		</div>
		<div class="head-right">
			{#if aside}{@render aside()}{/if}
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
	<div class="card-body" hidden={collapsed}>
		{@render children()}
	</div>

	<!-- Сноска первого знакомства: тот же значок, что у кнопки в шапке -->
	{#if showTip}
		<div class="card-tip">
			<UiIcon name="help" size={15} />
			<div class="card-tip-txt">
				{#each info.tips as tip, i (i)}
					<p>{tip}</p>
				{/each}
			</div>
			<button class="tip-x" type="button" onclick={dismissTip} aria-label="Скрыть подсказки" title="Скрыть подсказки">
				<UiIcon name="x" size={14} />
			</button>
		</div>
	{/if}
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
	/* Сноска первого знакомства: тише тела, но с той же иконкой, что открывает модалку */
	.card-tip {
		display: flex;
		align-items: flex-start;
		gap: var(--sp-4);
		margin-top: var(--sp-6);
		padding: var(--sp-5);
		border-radius: var(--r-md);
		background: var(--card2);
		color: var(--dim);
		font-size: var(--fs-sm);
		line-height: 1.45;
	}
	.card-tip :global(svg) {
		flex-shrink: 0;
		margin-top: 1px;
	}
	.card-tip-txt {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
	}
	.tip-x {
		width: 24px;
		height: 24px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: transparent;
		border: none;
		color: var(--dim);
		cursor: pointer;
		flex-shrink: 0;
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
