<script>
	/**
	 * ModuleList — блок модулей одного раздела на экране настроек.
	 *
	 * Порядок строк — это порядок карточек на странице: перетащили здесь, поменялось там.
	 * Справа у каждого блока есть иконка меню («три точки»): по нажатию открывается поповер
	 * с пунктами «Включить сортировку» и «Добавить модуль».
	 *
	 * Сортировка построена на «живой» перестановке массива + FLIP-анимации Svelte:
	 * строка под пальцем едет отдельным transform'ом, остальные переезжают силами
	 * `animate:flip`. Никаких ручных смещений через CSS-переменные — поэтому на отпускании
	 * ничего не «отпрыгивает» и не скачет.
	 */
	import { flip } from 'svelte/animate';
	import { flushSync } from 'svelte';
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

	/** { id, from, lastY, lift } — null, когда ничего не тащат */
	let drag = $state(null);

	/** Слоты строк в текущем порядке DOM: их offsetTop/offsetHeight — «честная» раскладка,
	 *  не испорченная transform'ами от FLIP. */
	function slotEls() {
		return listEl ? Array.from(listEl.children) : [];
	}

	function grab(e, id) {
		if (!sortingEnabled) return;
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		const from = modules.findIndex((m) => m.id === id);
		if (from < 0) return;
		e.preventDefault();
		// Сворачиваем спойлеры и сразу применяем раскладку, иначе меряем ещё старые высоты
		rowRefs.forEach((r) => r?.collapse?.());
		flushSync();
		if (!slotEls()[from]) return;
		drag = { id, from, lastY: e.clientY, lift: 0 };
	}

	/** Сколько чужих строк центрируется выше указанной точки — это и есть индекс вставки */
	function insertIndex(d, centerY) {
		const els = slotEls();
		let idx = 0;
		for (let i = 0; i < els.length; i += 1) {
			if (i === d.from) continue;
			const el = els[i];
			if (el.offsetTop + el.offsetHeight / 2 < centerY) idx += 1;
		}
		return idx;
	}

	function onMove(ev) {
		const d = drag;
		if (!d) return;
		const els = slotEls();
		const cur = els[d.from];
		if (!cur) return;

		// Верх строки «глазами пользователя»: её место в раскладке + текущий подъём
		const visualTop = cur.offsetTop + d.lift + (ev.clientY - d.lastY);
		d.lastY = ev.clientY;

		const target = insertIndex(d, visualTop + cur.offsetHeight / 2);
		if (target !== d.from) {
			const ids = modules.map((m) => m.id);
			const [moved] = ids.splice(d.from, 1);
			ids.splice(target, 0, moved);
			trackerState.reorderModules(block, ids);
			d.from = target;
			// Дожидаемся новой раскладки, чтобы пересчитать подъём без рывка
			flushSync();
		}

		const next = slotEls()[d.from];
		d.lift = next ? visualTop - next.offsetTop : 0;
	}

	function end() {
		if (!drag) return;
		drag = null;
	}

	$effect(() => {
		if (!drag) return;
		window.addEventListener('pointermove', onMove, { passive: true });
		window.addEventListener('pointerup', end);
		window.addEventListener('pointercancel', end);
		return () => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', end);
			window.removeEventListener('pointercancel', end);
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
					end();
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
				<button class="menu-btn" onclick={toggle} aria-label="Меню блока" type="button">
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
				<li
					class="slot"
					class:dragged={drag?.id === instance.id}
					animate:flip={{ duration: drag?.id === instance.id ? 0 : 180 }}
				>
					<ModuleRow
						bind:this={rowRefs[i]}
						{instance}
						onToggle={(id) => trackerState.toggleModule(id)}
						onRemove={modules.length > 1 ? (id) => trackerState.removeModule(id) : null}
						onGrab={grab}
						dragging={drag?.id === instance.id}
						lift={drag?.id === instance.id ? drag.lift : 0}
						canRemove={modules.length > 1}
						{sortingEnabled}
					/>
				</li>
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
	.mods.dragging-active {
		user-select: none;
		cursor: grabbing;
	}
	/* Слот держит разделитель и участвует во FLIP-анимации — сам себя он не двигает,
	   transform вешает только Svelte на время переезда. */
	.slot {
		list-style: none;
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
	.empty {
		font-size: var(--fs-sm);
		text-align: center;
		padding: var(--sp-4) 0;
		margin: 0;
	}
</style>
