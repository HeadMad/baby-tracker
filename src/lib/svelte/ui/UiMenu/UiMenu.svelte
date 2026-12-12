<script>
	/**
	 * UiMenu — поповер-меню под триггером.
	 *
	 * Триггер передаётся сниппетом и остаётся на месте — меню выпадает под ним.
	 * Содержимое — либо список пунктов (items), либо произвольный сниппет content:
	 * так собраны попап уведомлений и меню общих модулей в шапке.
	 * Закрывается по клику вне, по Esc и после выбора пункта.
	 */
	import UiIcon from '../UiIcon/index.js';

	let {
		open = $bindable(false),
		items = [],
		align = 'start',
		trigger,
		content = null,
		wide = false
	} = $props();

	let wrap = $state(null);
	let menuEl = $state(null);
	/** Сдвиг поповера по горизонтали: держит его в экране, когда триггер стоит
	 * у самого края (инструменты в шапке на узких экранах) */
	let shift = $state(0);

	$effect(() => {
		if (!open || !menuEl || !wrap) return;
		/* Меряем по триггеру и ширине поповера: сам поповер сдвинут, и его rect
		   для расчёта не годится */
		const r = wrap.getBoundingClientRect();
		const w = menuEl.offsetWidth;
		const base = align === 'end' ? r.right - w : r.left;
		const margin = 8;
		const vw = window.innerWidth;
		let next = 0;
		if (base < margin) next = margin - base;
		else if (base + w > vw - margin) next = vw - margin - (base + w);
		shift = Math.round(next);
	});

	$effect(() => {
		if (!open) shift = 0;
	});

	function pick(item) {
		if (item.disabled) return;
		open = false;
		item.onclick?.();
	}

	function onDocClick(e) {
		if (open && wrap && !wrap.contains(e.target)) open = false;
	}

	function onKey(e) {
		if (e.key === 'Escape') open = false;
	}

	$effect(() => {
		if (!open) return;
		document.addEventListener('click', onDocClick);
		document.addEventListener('keydown', onKey);
		return () => {
			document.removeEventListener('click', onDocClick);
			document.removeEventListener('keydown', onKey);
		};
	});
</script>

<div class="menu-wrap" bind:this={wrap}>
	{@render trigger({ toggle: () => (open = !open), open })}

	{#if open}
		<div
		bind:this={menuEl}
		class="menu align-{align}"
		class:wide
		role="menu"
		style:--menu-shift="{shift}px"
	>
			{#if content}
				{@render content({ close: () => (open = false) })}
			{:else}
				{#each items as item (item.label)}
				{#if item.separator}
					<div class="sep"></div>
				{:else}
					<button
						class="item"
						class:danger={item.danger}
						role={item.check !== undefined ? 'menuitemcheckbox' : 'menuitem'}
						aria-checked={item.check !== undefined ? !!item.check : undefined}
						disabled={item.disabled}
						onclick={() => pick(item)}
					>
						{#if item.icon}<UiIcon name={item.icon} size={17} />{/if}
						<span>{item.label}</span>
						{#if item.meta}<em>{item.meta}</em>{/if}
						{#if item.check}<span class="mark" aria-hidden="true"><UiIcon name="check" size={16} /></span>{/if}
					</button>
				{/if}
				{/each}
			{/if}
		</div>
	{/if}
</div>

<style>
	.menu-wrap {
		position: relative;
		min-width: 0;
	}
	.menu {
		position: absolute;
		top: calc(100% + var(--sp-3));
		/* Поповер обязан быть выше нижней навигации (--z-tabbar: 40), иначе меню
		   последней записи в длинной ленте прячется под таб-баром. */
		z-index: var(--z-pop);
		min-width: 210px;
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: var(--r-md);
		padding: var(--sp-3);
		box-shadow: 0 16px 40px rgb(0 0 0 / 0.28);
		animation: drop var(--dur-fast) ease;
	}
	.menu.wide {
		min-width: 268px;
		max-width: min(320px, calc(100vw - var(--sp-7) * 2));
	}
	/* Сдвиг от края экрана вычисляется в JS и приезжает переменной: поповер никогда
	   не вылезает за вьюпорт, к какому бы краю триггер ни стоял */
	.align-start {
		left: 0;
	}
	.align-end {
		right: 0;
	}
	.menu {
		translate: var(--menu-shift, 0) 0;
	}
	.item {
		width: 100%;
		display: flex;
		align-items: center;
		gap: var(--sp-4);
		padding: var(--sp-5) var(--sp-5);
		border: none;
		background: transparent;
		border-radius: var(--r-sm);
		color: var(--text);
		font-size: var(--fs-md);
		text-align: left;
		cursor: pointer;
	}
	.item :global(svg) {
		color: var(--dim);
		flex-shrink: 0;
	}
	.item span {
		flex: 1;
		min-width: 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	/* Отметка состояния пункта: галочка справа, вне flex-растяжки текста */
	.item span.mark {
		flex: 0 0 auto;
		color: var(--accent);
	}
	.item em {
		font-style: normal;
		font-size: var(--fs-xs);
		color: var(--dim);
	}
	.item:active {
		background: var(--card2);
	}
	.item:disabled {
		opacity: 0.4;
	}
	.item.danger {
		color: var(--danger);
	}
	.item.danger :global(svg) {
		color: var(--danger);
	}
	.sep {
		height: 1px;
		background: var(--border);
		margin: var(--sp-2) var(--sp-3);
	}
	@keyframes drop {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}
</style>
