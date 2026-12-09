<script>
	/**
	 * ModuleList — блок модулей одного раздела на экране настроек.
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
	let rowRefs = $state([]);

	let drag = $state(null); // { id, from, startY, dy, over, heights }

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

	function commit() {
		const state = drag;
		if (!state) return;
		drag = null;
		const { from, over } = state;
		if (over === from) return;
		const ids = modules.map((m) => m.id);
		const [moved] = ids.splice(from, 1);
		ids.splice(over, 0, moved);
		trackerState.reorderModules(block, ids);
	}

	$effect(() => {
		const state = drag;
		if (!state) return;

		const move = (ev) => {
			state.dy = ev.clientY - state.startY;
			const newOver = targetFor(state, state.dy);
			if (newOver !== state.over) {
				// Immediate reorder without CSS offset jump: swap in state array directly during drag preview
				state.over = newOver;
				const ids = modules.map((m) => m.id);
				const [moved] = ids.splice(state.from, 1);
				ids.splice(newOver, 0, moved);
				// Update startY and from so index tracking stays perfectly anchored without jumps
				state.from = newOver;
				state.startY = ev.clientY;
				state.dy = 0;
				trackerState.reorderModules(block, ids);
			}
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
					bind:this={rowRefs[i]}
					{instance}
					onToggle={(id) => trackerState.toggleModule(id)}
					onRemove={modules.length > 1 ? (id) => trackerState.removeModule(id) : null}
					onGrab={grab}
					dragging={drag?.id === instance.id}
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
	.mods {
		list-style: none;
		padding: 0;
		margin: 0;
		display: flex;
		flex-direction: column;
		position: relative;
	}
	.empty {
		font-size: var(--fs-sm);
		text-align: center;
		padding: var(--sp-4) 0;
		margin: 0;
	}
</style>
