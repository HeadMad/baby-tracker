<script>
	/**
	 * ModuleList — блок модулей одного раздела на экране настроек.
	 *
	 * Порядок строк — это порядок карточек на странице: перетащили здесь, поменялось там.
	 * Справа у каждого блока есть иконка меню («три точки»): по нажатию открывается поповер
	 * с пунктами «Включить сортировку» и «Добавить модуль».
	 * Пока сортировка выключена (по умолчанию), ручки перетаскивания (grip) скрыты.
	 */
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiMenu from '$lib/svelte/ui/UiMenu/index.js';
	import ModuleRow from '../ModuleRow/index.js';
	import { trackerState, uiState } from '$lib/svelte/state/index.js';
	import { BLOCKS, typesFor } from '$lib/js/Modules/index.js';

	let { block } = $props();

	const meta = $derived(BLOCKS[block]);
	const modules = $derived(trackerState.allModules(block));

	let listEl = $state(null);
	let sortingEnabled = $state(false);

	/** { id, from, startY, dy, over, heights } — null, когда ничего не тащат */
	let drag = $state(null);

	function grab(e, id) {
		if (!sortingEnabled) return;
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		const nodes = Array.from(listEl?.querySelectorAll('li.mod') ?? []);
		const from = modules.findIndex((m) => m.id === id);
		if (from < 0 || nodes.length !== modules.length) return;
		e.preventDefault();
		rowRefs.forEach((r) => r?.collapse?.());
		drag = {
			id,
			from,
			startY: e.clientY,
			dy: 0,
			over: from,
			heights: nodes.map((n) => n.getBoundingClientRect().height)
		};
	}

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
		if (!state) return;
		drag = null;
		setTimeout(() => {
			if (state.over === state.from) return;
			const ids = modules.map((m) => m.id);
			const [moved] = ids.splice(state.from, 1);
			ids.splice(state.over, 0, moved);
			trackerState.reorderModules(block, ids);
		}, 160);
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

	function addModule() {
		const used = new Set(modules.map((m) => m.type));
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
		{#if sortingEnabled}
			<button
				class="sort-toggle-btn active"
				onclick={() => {
					sortingEnabled = false;
				}}
				aria-label="Завершить сортировку"
				type="button"
				title="Завершить сортировку"
			>
				<UiIcon name="check" size={16} />
			</button>
		{/if}
		<span class="block-icon"><UiIcon name={meta.icon} size={18} /></span>
		<div class="head-txt">
			<h3>{meta.label}</h3>
			<span class="muted">{meta.hint}</span>
		</div>
		<em class="count">{modules.length}</em>

		{#if sortingEnabled}
			<button
				class="sort-toggle-btn active"
				onclick={() => {
					sortingEnabled = false;
				}}
				aria-label="Завершить сортировку"
				type="button"
				title="Завершить сортировку"
			>
				<UiIcon name="check" size={16} />
			</button>
		{/if}

		<UiMenu align="end" wide>
			{#snippet trigger({ toggle })}
				<button
					class="menu-btn"
					onclick={toggle}
					aria-label="Меню блока"
					type="button"
				>
					<UiIcon name="more" size={18} />
				</button>
			{/snippet}

			{#snippet content({ close })}
				<div class="menu-items">
					<button
						class="menu-item"
						onclick={() => {
							sortingEnabled = !sortingEnabled;
							close();
						}}
						type="button"
					>
						<UiIcon name={sortingEnabled ? 'check' : 'chevron'} size={15} />
						<span>{sortingEnabled ? 'Выключить сортировку' : 'Включить сортировку'}</span>
					</button>
					<button
						class="menu-item"
						onclick={() => {
							addModule();
							close();
						}}
						type="button"
					>
						<UiIcon name="plus" size={15} />
						<span>Добавить модуль</span>
					</button>
				</div>
			{/snippet}
		</UiMenu>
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
					{sortingEnabled}
				/>
			{/each}
		</ul>
	{:else}
		<p class="empty muted">Пока пусто — добавьте первый модуль.</p>
	{/if}
</section>

<style>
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
	.block-icon {
		width: 36px;
		height: 36px;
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
	.sort-toggle-btn {
		width: 32px;
		height: 32px;
		display: grid;
		place-items: center;
		border: none;
		background: var(--card2);
		color: var(--primary);
		cursor: pointer;
		border-radius: var(--r-sm);
		flex-shrink: 0;
	}
	.sort-toggle-btn:hover {
		background: var(--card2);
		color: var(--text);
	}
	.menu-btn {
		width: 32px;
		height: 32px;
		display: grid;
		place-items: center;
		border: none;
		background: transparent;
		color: var(--dim);
		cursor: pointer;
		border-radius: var(--r-sm);
	}
	.menu-btn:hover {
		background: var(--card2);
		color: var(--text);
	}
	.menu-items {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.menu-item {
		width: 100%;
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		padding: var(--sp-3) var(--sp-4);
		background: transparent;
		border: none;
		color: var(--text);
		font-size: var(--fs-sm);
		font-weight: 500;
		cursor: pointer;
		text-align: left;
		white-space: nowrap;
		border-radius: var(--r-sm);
	}
	.menu-item:hover {
		background: var(--card2);
	}
	.mods {
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
	}
	.empty {
		margin: 0;
		padding: var(--sp-4) 0;
		text-align: center;
		font-size: var(--fs-sm);
	}
</style>
