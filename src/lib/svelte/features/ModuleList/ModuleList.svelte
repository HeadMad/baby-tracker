<script>
	/**
	 * ModuleList — блок модулей одного раздела на экране настроек.
	 *
	 * Порядок строк — это порядок карточек на странице: перетащили здесь, поменялось там.
	 * Перетаскивание своё, на Pointer Events, и оно видимое: строка поднимается
	 * с тенью и едет за пальцем, остальные расходятся, освобождая место. Системный
	 * HTML5-DnD так не умеет (нет теней, нет промежуточного положения), а на тач-экранах
	 * его просто нет — поэтому свои обработчики, а не draggable.
	 *
	 * Ширина блока фиксирована, высоты строк измеряются при старте — пересчёт позиций
	 * идёт по ним, а не по индексам, поэтому строки разной высоты не ломают расстановку.
	 */
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import ModuleRow from '../ModuleRow/index.js';
	import { trackerState, uiState } from '$lib/svelte/state/index.js';
	import { BLOCKS, typesFor } from '$lib/js/Modules/index.js';

	let { block } = $props();

	const meta = $derived(BLOCKS[block]);
	const modules = $derived(trackerState.allModules(block));

	let listEl = $state(null);

	/** { id, from, startY, dy, over, heights } — null, когда ничего не тащат */
	let drag = $state(null);

	function grab(e, id) {
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		const nodes = Array.from(listEl?.querySelectorAll('li.mod') ?? []);
		const from = modules.findIndex((m) => m.id === id);
		if (from < 0 || nodes.length !== modules.length) return;
		e.preventDefault();
		drag = {
			id,
			from,
			startY: e.clientY,
			dy: 0,
			over: from,
			heights: nodes.map((n) => n.getBoundingClientRect().height)
		};
	}

	/** Куда встанет строка, если отпустить сейчас: по центру перетаскиваемой */
	function targetFor(state, dy) {
		const tops = [];
		let y = 0;
		for (const h of state.heights) {
			tops.push(y + h / 2);
			y += h;
		}
		const center = tops[state.from] + dy;
		let idx = 0;
		for (let i = 0; i < tops.length; i++) if (center >= tops[i]) idx = i;
		return Math.max(0, Math.min(state.heights.length - 1, idx));
	}

	/** Смещение строки в пикселях: приподнимаем всё, что между «откуда» и «куда» */
	function offsetFor(i) {
		if (!drag) return 0;
		if (i === drag.from) return drag.dy;
		const h = drag.heights[drag.from];
		if (drag.from < drag.over && i > drag.from && i <= drag.over) return -h;
		if (drag.over < drag.from && i >= drag.over && i < drag.from) return h;
		return 0;
	}

	function commit() {
		const state = drag;
		drag = null;
		if (!state || state.over === state.from) return;
		const ids = modules.map((m) => m.id);
		const [moved] = ids.splice(state.from, 1);
		ids.splice(state.over, 0, moved);
		trackerState.reorderModules(block, ids);
	}

	$effect(() => {
		const state = drag;
		if (!state) return;

		const move = (ev) => {
			state.dy = ev.clientY - state.startY;
			state.over = targetFor(state, state.dy);
		};
		const finish = () => commit();

		window.addEventListener('pointermove', move, { passive: true });
		window.addEventListener('pointerup', finish);
		window.addEventListener('pointercancel', finish);
		return () => {
			window.removeEventListener('pointermove', move);
			window.removeEventListener('pointerup', finish);
			window.removeEventListener('pointercancel', finish);
		};
	});

	function add() {
		/* Сначала предлагаем то, чего в блоке ещё нет. Если все готовые модули уже стоят —
		   добавляем типовой: название и иконка задаются в настройках, поэтому кнопка
		   никогда не бывает бесполезной. */
		const used = new Set(modules.map((m) => m.type));
		/* Типовой модуль («Напоминания») не добавляем автоматом вместо незанятых:
		   он работает только как запасной вариант, когда готовые уже стоят. */
		const free = typesFor(block).filter(
			(t) => t.block === block && !t.generic && !t.repeatable && !used.has(t.id)
		);
		const type = free[0]?.id || 'reminders';
		const id = trackerState.addModule(block, type);
		if (id) uiState.openModuleSettings(id);
	}
</script>

<section class="block">
	<header class="block-head">
		<span class="block-icon"><UiIcon name={meta.icon} size={18} /></span>
		<div class="head-txt">
			<h3>{meta.label}</h3>
			<span class="muted">{meta.hint}</span>
		</div>
		<em class="count">{modules.length}</em>
	</header>

	{#if modules.length}
		<ul class="mods" bind:this={listEl} class:dragging-active={!!drag}>
			{#each modules as instance, i (instance.id)}
				<ModuleRow
					{instance}
					onToggle={(id) => trackerState.toggleModule(id)}
					onRemove={modules.length > 1 ? (id) => trackerState.removeModule(id) : null}
					onGrab={grab}
					dragging={drag?.id === instance.id}
					offset={offsetFor(i)}
					canRemove={modules.length > 1}
				/>
			{/each}
		</ul>
	{:else}
		<p class="empty muted">Пока пусто — добавьте первый модуль.</p>
	{/if}

	<button class="add" onclick={add} type="button">
		<UiIcon name="plus" size={16} />
		Добавить модуль
	</button>
</section>

<style>
	.block {
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: var(--r-xl);
		padding: 0 var(--sp-6) var(--sp-5);
		margin-bottom: var(--sp-7);
	}
	.block-head {
		display: flex;
		align-items: center;
		gap: var(--sp-4);
		padding: var(--sp-5) 0;
		border-bottom: 1px solid var(--border);
	}
	.head-txt {
		min-width: 0;
	}
	.block-head h3 {
		font-size: var(--fs-base);
		font-weight: 700;
	}
	.block-head .muted {
		display: block;
		font-size: var(--fs-xs);
		margin-top: 2px;
	}
	.block-icon {
		width: 36px;
		height: 36px;
		border-radius: var(--r-sm);
		display: grid;
		place-items: center;
		background: var(--accent-soft);
		color: var(--accent);
		flex-shrink: 0;
	}
	.count {
		margin-left: auto;
		font-style: normal;
		font-size: var(--fs-sm);
		color: var(--dim);
		font-variant-numeric: tabular-nums;
	}
	.mods {
		list-style: none;
		position: relative;
	}
	.dragging-active {
		user-select: none;
	}
	.empty {
		padding: var(--sp-6) 0;
	}
	.add {
		margin-top: var(--sp-4);
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--sp-3);
		min-height: var(--tap);
		border: 1px dashed var(--border);
		border-radius: var(--r-md);
		background: transparent;
		color: var(--dim);
		font-size: var(--fs-sm);
		font-weight: 600;
		cursor: pointer;
	}
	.add:active {
		background: var(--card2);
	}
</style>
