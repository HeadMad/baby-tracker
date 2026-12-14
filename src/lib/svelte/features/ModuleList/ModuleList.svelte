<script>
	/**
	 * ModuleList — блок модулей одного раздела на экране настроек.
	 *
	 * Порядок строк — это порядок карточек на странице: перетащили здесь, поменялось там.
	 *
	 * Блок не карточка: список идёт прямо по странице. Над ним — панель с действиями, чтобы они были
	 * в один тап, а не спрятаны в меню «три точки». Кнопка сортировки одна и работает тумблером:
	 * «Сортировать» включает ручки и превращается в «Готово», оно же их и убирает. Отдельная галочка
	 * над колонкой ручек не нужна — состояние видно по самой кнопке.
	 *
	 * Сортировка построена на «живой» перестановке массива + FLIP-анимации Svelte:
	 * строка под пальцем едет отдельным transform'ом, остальные переезжают силами
	 * `animate:flip`. Никаких ручных смещений через CSS-переменные — поэтому на отпускании
	 * ничего не «отпрыгивает» и не скачет.
	 */
	import { flip } from 'svelte/animate';
	import { flushSync } from 'svelte';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
		import ModuleRow from '../ModuleRow/index.js';
	import { trackerState, uiState } from '$lib/svelte/state/index.js';
	import { typesFor } from '$lib/js/Modules/index.js';

	let { block } = $props();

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

	/** Одна кнопка на оба состояния: включили — она же выключает, ручки появляются в строках */
	function toggleSort() {
		sortingEnabled = !sortingEnabled;
		end();
	}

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

<!-- Панель действий: кнопки слева и отбиты линией от списка — они относятся ко всему
     списку. Блок не карточка: своего фона у него нет, подложку несёт каждая строка,
     поэтому список читается как набор карточек, а не как таблица с разделителями -->
<div class="panel">
	<div class="tools">
		<button
			class="tool-btn"
			class:on={sortingEnabled}
			onclick={toggleSort}
			aria-pressed={sortingEnabled}
			type="button"
		>
			<UiIcon name={sortingEnabled ? 'check' : 'grip'} size={15} />
			<span>{sortingEnabled ? 'Готово' : 'Сортировать'}</span>
		</button>
		<button class="tool-btn" onclick={addModule} type="button">
			<UiIcon name="plus" size={15} />
			<span>Добавить</span>
		</button>
	</div>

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
</div>

<style>
	/* Блок — не карточка: своего фона нет, вокруг открытая страница */
	.panel {
		display: flex;
		flex-direction: column;
	}
	/* Действия слева и отбиты линией от списка: они относятся ко всему списку.
	   Сами кнопки — обычные ghost-кнопки, обводку им не даём, режим видно по заливке */
	.tools {
		display: flex;
		align-items: center;
		gap: var(--sp-2);
		padding-bottom: var(--sp-4);
		margin-bottom: var(--sp-5);
		border-bottom: 1px solid var(--border);
	}
	.tool-btn {
		display: inline-flex;
		align-items: center;
		gap: var(--sp-2);
		min-height: 38px;
		padding: 0 var(--btn-px-sm);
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
	.tool-btn:hover {
		background: var(--card2);
		color: var(--text);
	}
	/* Сортировка включена: та же кнопка стала «Готово» и подсвечена — режим видно
	   без отдельной галочки */
	.tool-btn.on {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.mods {
		list-style: none;
		padding: 0;
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
		position: relative;
	}
	.mods.dragging-active {
		user-select: none;
		cursor: grabbing;
	}
	/* Строка — самостоятельная карточка на полупрозрачной подложке: обводки нет,
	   место разделителя занимает воздух между подложками.
	   Слот участвует в FLIP-анимации — сам себя он не двигает, transform вешает
	   только Svelte на время переезда. */
	.slot {
		list-style: none;
		position: relative;
		background: var(--tile);
		border-radius: var(--r-md);
	}
	/* Пока строку тащат, подложка не нужна: строка едет своей плашкой поверх списка */
	.slot.dragged {
		z-index: 5;
		background: transparent;
	}
	.empty {
		font-size: var(--fs-sm);
		text-align: center;
		padding: var(--sp-4) 0;
		margin: 0;
	}
</style>
