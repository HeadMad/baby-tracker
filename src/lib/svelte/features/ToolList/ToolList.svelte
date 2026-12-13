<script>
	/**
	 * ToolList — блок инструментов шапки на экране настроек.
	 *
	 * Устроен как `ModuleList`: над списком панель с действиями, ниже строки со свитчером справа.
	 * Блок не карточка — список идёт прямо по странице. Сортировка включается той же кнопкой,
	 * что и выключается: «Сортировать» → «Готово». Пока она включена, слева у строк появляется
	 * ручка, и перетаскивание меняет порядок кнопок в шапке.
	 *
	 * Разница только в том, что инструменты не добавляются и не имеют своих настроек:
	 * их два, они либо есть в шапке, либо выключены. Порядок строк сверху вниз — порядок
	 * кнопок слева направо, он общий для всех страниц.
	 */
	import { flip } from 'svelte/animate';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
		import UiSwitch from '$lib/svelte/ui/UiSwitch/index.js';
	import { trackerState, noiseState } from '$lib/svelte/state/index.js';
	import { TOOLS } from '$lib/js/Tools/index.js';

	const toolsOrder = $derived(trackerState.toolsOrder);
	const toolsOff = $derived(trackerState.toolsOff);
	const onCount = $derived(toolsOrder.length - toolsOff.length);

	let listEl = $state(null);
	let sortingEnabled = $state(false);
	let dragKey = $state(null);

	function grab(e, key) {
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		e.preventDefault();
		dragKey = key;
		e.currentTarget.setPointerCapture?.(e.pointerId);
	}

	function move(e) {
		if (!dragKey || !listEl) return;
		const slots = Array.from(listEl.children);
		if (!slots.length) return;
		let target = 0;
		for (const el of slots) {
			const r = el.getBoundingClientRect();
			if (r.top + r.height / 2 < e.clientY) target++;
		}
		target = Math.max(0, Math.min(slots.length - 1, target));
		const cur = toolsOrder.indexOf(dragKey);
		if (target === cur) return;
		const next = [...toolsOrder];
		const [moved] = next.splice(cur, 1);
		next.splice(target, 0, moved);
		trackerState.reorderTools(next);
	}

	function end() {
		dragKey = null;
	}

	/** Свитчер: выключение шума гасит звук, иначе он играл бы без кнопки на виду */
	function toggle(key) {
		const wasOn = !toolsOff.includes(key);
		trackerState.toggleTool(key);
		if (wasOn && key === 'noise') noiseState.stop();
	}

	/** Одна кнопка на оба состояния: включили — она же выключает, ручки появляются в строках */
	function toggleSort() {
		sortingEnabled = !sortingEnabled;
		end();
	}

	/** «Выключить все» гасит и звук: белый шум без кнопки в шапке играл бы невидимо */
	function toggleAll() {
		const all = onCount === toolsOrder.length;
		trackerState.setAllTools(!all);
		if (all) noiseState.stop();
	}
</script>

<section class="block">
	<div class="panel">
		<button
			class="panel-btn"
			class:on={sortingEnabled}
			onclick={toggleSort}
			aria-pressed={sortingEnabled}
			type="button"
		>
			<UiIcon name={sortingEnabled ? 'check' : 'grip'} size={15} />
			<span>{sortingEnabled ? 'Готово' : 'Сортировать'}</span>
		</button>
		<button class="panel-btn" onclick={toggleAll} type="button">
			<UiIcon name={onCount === toolsOrder.length ? 'x' : 'check'} size={15} />
			<span>{onCount === toolsOrder.length ? 'Выключить все' : 'Включить все'}</span>
		</button>
	</div>

	<ul class="tools" bind:this={listEl} class:dragging-active={!!dragKey}>
		{#each toolsOrder as key (key)}
			{@const tool = TOOLS[key]}
			{@const on = !toolsOff.includes(key)}
			<li class="slot" class:dragged={dragKey === key} animate:flip={{ duration: 180 }}>
				<div class="tool" class:off={!on}>
					{#if sortingEnabled}
						<button
							class="grip"
							onpointerdown={(e) => grab(e, key)}
							onpointermove={move}
							onpointerup={end}
							onpointercancel={end}
							aria-label="Перетащить инструмент"
							type="button"
						>
							<UiIcon name="grip" size={16} />
						</button>
					{/if}

					<span class="tool-icon"><UiIcon name={tool.icon} size={17} /></span>
					<span class="tool-txt">
						<span class="txt">{tool.label}</span>
						<span class="muted">{tool.hint}</span>
					</span>

					<UiSwitch checked={on} label="" onChange={() => toggle(key)} />
				</div>
			</li>
		{/each}
	</ul>

	{#if !onCount}
		<p class="empty muted">Оба инструмента выключены — в шапке останется только действие страницы.</p>
	{/if}
</section>

<style>
	/* Блок больше не карточка: панель и список идут прямо по странице, без общей плашки */
	.block {
		display: flex;
		flex-direction: column;
		/* Панель отделена от списка линией, поэтому до первой строки хватает 10px:
		   резать блок второй раз отступом не нужно. Иконки кнопок и строк совпадают без
		   подгонки: у кнопки левое поле --sp-4, ровно на столько сдвинут значок в строке */
		gap: var(--sp-5);
	}
	/* Панель над списком: то, что раньше пряталось в меню «три точки», теперь в один тап.
	   Подложки нет — это строка управления, а не плашка: от списка её держит линия,
	   от шапки страницы — padding-top страницы */
	.panel {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: var(--sp-2);
		padding: 0 0 var(--sp-3);
		border-bottom: 1px solid var(--border);
	}
	.panel-btn {
		display: inline-flex;
		align-items: center;
		gap: var(--sp-2);
		min-height: 38px;
		padding: 0 var(--sp-4);
		border: none;
		border-radius: var(--r-sm);
		background: transparent;
		color: var(--dim);
		font-size: var(--fs-sm);
		font-weight: 600;
		cursor: pointer;
		white-space: nowrap;
		transition:
			background var(--dur-fast) ease,
			color var(--dur-fast) ease;
	}
	.panel-btn:hover {
		background: var(--card2);
		color: var(--text);
	}
	/* Сортировка включена: та же кнопка стала «Готово» и подсвечена — режим видно без отдельной галочки */
	.panel-btn.on {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.tools {
		list-style: none;
		padding: 0;
		margin: 0;
		display: flex;
		flex-direction: column;
		position: relative;
	}
	.tools.dragging-active {
		user-select: none;
		cursor: grabbing;
	}
	.slot {
		position: relative;
		border-bottom: 1px solid var(--border);
	}
	.slot:last-child {
		border-bottom: none;
	}
	.slot.dragged {
		z-index: 5;
		border-bottom-color: transparent;
	}

	.tool {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		min-height: 52px;
		padding: var(--sp-2) 0;
	}
	.tool.off .tool-icon,
	.tool.off .tool-txt {
		opacity: 0.45;
	}
	.grip {
		width: 24px;
		height: 32px;
		display: grid;
		place-items: center;
		border: none;
		border-radius: var(--r-sm);
		background: transparent;
		color: var(--dim);
		opacity: 0.55;
		cursor: grab;
		touch-action: none;
		flex-shrink: 0;
	}
	.grip:active {
		cursor: grabbing;
		background: var(--card2);
	}
	.tool-icon {
		width: 32px;
		height: 32px;
		border-radius: var(--r-sm);
		display: grid;
		place-items: center;
		background: var(--card2);
		color: var(--dim);
		flex-shrink: 0;
	}
	.tool-txt {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.tool-txt .txt {
		font-size: var(--fs-md);
		font-weight: 600;
	}
	.tool-txt .muted {
		font-size: var(--fs-sm);
	}
	.empty {
		font-size: var(--fs-sm);
		text-align: center;
		padding: var(--sp-3) 0 0;
		margin: 0;
	}
</style>
