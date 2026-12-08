<script>
	/**
	 * ModuleList — блок модулей одного раздела на экране настроек.
	 *
	 * Порядок строк — это порядок карточек на странице: перетащил здесь,
	 * поменялось там. Внизу кнопка «Добавить» — она создаёт универсальный
	 * модуль (конструктор), из которого настройками собирается нужный.
	 */
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import ModuleRow from '../ModuleRow/index.js';
	import { trackerState, uiState } from '$lib/svelte/state/index.js';
	import { BLOCKS } from '$lib/js/Modules/index.js';

	let { block } = $props();

	const meta = $derived(BLOCKS[block]);
	const modules = $derived(trackerState.allModules(block));

	let dragId = $state(null);

	function toggle(id) {
		trackerState.toggleModule(id);
	}

	function remove(id) {
		trackerState.removeModule(id);
	}

	function move(id, dir) {
		const ids = modules.map((m) => m.id);
		const i = ids.indexOf(id);
		const to = i + dir;
		if (i < 0 || to < 0 || to >= ids.length) return;
		ids.splice(to, 0, ids.splice(i, 1)[0]);
		trackerState.reorderModules(block, ids);
	}

	function onDragStart(e, id) {
		dragId = id;
		e.dataTransfer.effectAllowed = 'move';
	}

	function onDragOver(e) {
		e.preventDefault();
		e.dataTransfer.dropEffect = 'move';
	}

	function onDrop(e, targetId) {
		e.preventDefault();
		const from = modules.findIndex((m) => m.id === dragId);
		const to = modules.findIndex((m) => m.id === targetId);
		if (from < 0 || to < 0 || from === to) return;
		const ids = modules.map((m) => m.id);
		ids.splice(to, 0, ids.splice(from, 1)[0]);
		trackerState.reorderModules(block, ids);
		dragId = null;
	}

	function add() {
		const id = trackerState.addModule(block, 'reminder');
		if (id) uiState.openModuleSettings(id);
	}
</script>

<section class="block">
	<header class="block-head">
		<span class="block-icon"><UiIcon name={meta.icon} size={18} /></span>
		<div>
			<h3>{meta.label}</h3>
			<span class="muted">{meta.hint}</span>
		</div>
		<em class="count">{modules.length}</em>
	</header>

	{#if modules.length}
		<ul class="mods">
			{#each modules as instance, i (instance.id)}
				<ModuleRow
					{instance}
					onToggle={toggle}
					onRemove={modules.length > 1 ? remove : null}
					onMoveUp={i > 0 ? (id) => move(id, -1) : null}
					onMoveDown={i < modules.length - 1 ? (id) => move(id, 1) : null}
					{onDragStart}
					{onDragOver}
					{onDrop}
					dragging={dragId === instance.id}
					canRemove={modules.length > 1}
				/>
			{/each}
		</ul>
	{:else}
		<p class="empty muted">Пока пусто — добавьте первый модуль.</p>
	{/if}

	<button class="add" onclick={add}>
		<UiIcon name="plus" size={16} />
		Добавить модуль
	</button>
</section>

<style>
	.block {
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: var(--r-xl);
		padding: var(--sp-6) var(--sp-7) var(--sp-5);
		margin-bottom: var(--sp-7);
	}
	.block-head {
		display: flex;
		align-items: center;
		gap: var(--sp-4);
		padding-bottom: var(--sp-5);
		border-bottom: 1px solid var(--border);
	}
	.block-head h3 {
		font-size: var(--fs-base);
		font-weight: 700;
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
		font-size: var(--fs-xs);
		font-weight: 700;
		color: var(--dim);
		background: var(--card2);
		border-radius: var(--r-pill);
		padding: 2px 8px;
	}
	.mods {
		margin: 0;
		padding: 0;
	}
	.empty {
		padding: var(--sp-6) 0;
	}
	.add {
		width: 100%;
		margin-top: var(--sp-4);
		min-height: var(--tap);
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--sp-3);
		border: 1px dashed var(--border);
		border-radius: var(--r-md);
		background: transparent;
		color: var(--dim);
		font-size: var(--fs-sm);
		font-weight: 600;
		cursor: pointer;
		transition: color var(--dur-fast) ease, border-color var(--dur-fast) ease;
	}
	.add:active {
		color: var(--accent);
		border-color: var(--accent);
	}
</style>
