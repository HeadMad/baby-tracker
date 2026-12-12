<script>
	/**
	 * ToolList — блок инструментов шапки на экране настроек.
	 *
	 * Устроен как `ModuleList`: шапка блока с иконкой, названием, счётчиком и меню «три точки»,
	 * ниже строки со свитчером справа. Сортировка включается из меню — тогда слева у строк
	 * появляется ручка, и перетаскивание меняет порядок кнопок в шапке.
	 *
	 * Разница только в том, что инструменты не добавляются и не имеют своих настроек:
	 * их два, они либо есть в шапке, либо выключены. Порядок строк сверху вниз — порядок
	 * кнопок слева направо, он общий для всех страниц.
	 */
	import { flip } from 'svelte/animate';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiMenu from '$lib/svelte/ui/UiMenu/index.js';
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

	function stopSorting() {
		sortingEnabled = false;
		end();
	}
</script>

<section class="block">
	<header class="block-head">
		{#if sortingEnabled}
			<button
				class="sort-toggle-btn active"
				onclick={stopSorting}
				aria-label="Завершить сортировку"
				title="Завершить сортировку"
				type="button"
			>
				<UiIcon name="check" size={16} />
			</button>
		{/if}
		<span class="block-icon"><UiIcon name="sliders" size={18} /></span>
		<div class="head-txt">
			<h3>Инструменты в шапке</h3>
			<span class="muted">Кнопки справа от действия страницы</span>
		</div>
		<em class="count">{onCount}</em>

		<UiMenu align="end" wide>
			{#snippet trigger({ toggle: openMenu })}
				<button class="menu-btn" onclick={openMenu} aria-label="Меню блока" type="button">
					<UiIcon name="more" size={18} />
				</button>
			{/snippet}

			{#snippet content({ close })}
				<div class="menu-items">
					<button
						class="menu-item"
						onclick={() => {
							sortingEnabled = !sortingEnabled;
							end();
							close();
						}}
						type="button"
					>
						<UiIcon name={sortingEnabled ? 'check' : 'chevron'} size={15} />
						<span>{sortingEnabled ? 'Выключить сортировку' : 'Включить сортировку'}</span>
					</button>
					{#if onCount === toolsOrder.length}
						<button
							class="menu-item"
							onclick={() => {
								trackerState.setAllTools(false);
								noiseState.stop();
								close();
							}}
							type="button"
						>
							<UiIcon name="x" size={15} />
							<span>Выключить все</span>
						</button>
					{:else}
						<button
							class="menu-item"
							onclick={() => {
								trackerState.setAllTools(true);
								close();
							}}
							type="button"
						>
							<UiIcon name="check" size={15} />
							<span>Включить все</span>
						</button>
					{/if}
				</div>
			{/snippet}
		</UiMenu>
	</header>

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
	/* Карточка та же, что у блока модулей: блок — это и есть карточка на странице */
	.block {
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: var(--r-lg);
		padding: var(--sp-5) var(--sp-6);
		display: flex;
		flex-direction: column;
		gap: var(--sp-4);
	}
	.block-head {
		display: flex;
		align-items: center;
		gap: var(--sp-4);
	}
	.sort-toggle-btn {
		width: 32px;
		height: 32px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--card2);
		border: none;
		color: var(--primary);
		cursor: pointer;
		flex-shrink: 0;
		transition: background var(--dur-fast) ease;
	}
	.sort-toggle-btn:hover {
		background: var(--border);
	}
	.block-icon {
		width: 34px;
		height: 34px;
		border-radius: var(--r-md);
		display: grid;
		place-items: center;
		background: var(--card2);
		color: var(--primary);
		flex-shrink: 0;
	}
	.head-txt {
		flex: 1;
		min-width: 0;
	}
	.head-txt h3 {
		font-size: var(--fs-md);
		font-weight: 600;
		color: var(--text);
		margin: 0;
	}
	.head-txt .muted {
		font-size: var(--fs-xs);
		display: block;
		margin-top: 2px;
	}
	.count {
		font-style: normal;
		font-size: var(--fs-xs);
		font-weight: 600;
		background: var(--card2);
		color: var(--dim);
		padding: 2px 8px;
		border-radius: 999px;
		flex-shrink: 0;
	}
	.menu-btn {
		width: 32px;
		height: 32px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: transparent;
		border: none;
		color: var(--dim);
		cursor: pointer;
		transition: background var(--dur-fast) ease;
	}
	.menu-btn:hover {
		background: var(--card2);
		color: var(--text);
	}
	.menu-items {
		display: flex;
		flex-direction: column;
		padding: var(--sp-1);
	}
	.menu-item {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		padding: var(--sp-2) var(--sp-3);
		background: transparent;
		border: none;
		border-radius: var(--r-sm);
		color: var(--text);
		font-size: var(--fs-sm);
		cursor: pointer;
		text-align: left;
		white-space: nowrap;
	}
	.menu-item:hover {
		background: var(--card2);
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
