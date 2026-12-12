<script>
	/**
	 * GenericCard — универсальный модуль.
	 *
	 * Один и тот же компонент рисует и «Таблетки ребёнка», и «Процедуры»,
	 * и «Приём врача»: всё различие — в настройках. Режим list ведёт отметки,
	 * режим meds переиспользует аптечку, режим note — длинные записи.
	 */
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import MedsCard from '../MedsCard/index.js';
	import { trackerState, toastState } from '$lib/svelte/state/index.js';
	import { fmtT } from '$lib/js/Date/index.js';
	import { moduleInfo } from '$lib/js/Modules/index.js';

	let { instance, cardId = '' } = $props();

	const settings = $derived(instance.settings || {});
	const title = $derived(settings.title || 'Модуль');
	const icon = $derived(settings.icon || 'bell');
	const mode = $derived(settings.mode || 'list');

	const items = $derived(mode === 'meds' ? [] : trackerState.genericItems(instance.id));

	let draft = $state('');

	function add() {
		const text = draft.trim();
		if (!text) return;
		const id = trackerState.addGeneric(instance.id, { title: text });
		if (!id) return;
		trackerState.removeGeneric; /* откат ниже — по id */
		toastState.pushUndo(`«${text}» — записано`, () => trackerState.removeGeneric(id));
		draft = '';
	}
</script>

{#if mode === 'meds'}
	<MedsCard owner="child" {title} {cardId} />
{:else}
	<UiCard {title} {icon} collapsible {cardId} info={moduleInfo(instance.type)}>
		<div class="add-row">
			<input
				class="input"
				bind:value={draft}
				placeholder={mode === 'note' ? 'Новая запись' : 'Что отметить'}
				maxlength="120"
				onkeydown={(e) => e.key === 'Enter' && add()}
			/>
			<UiButton variant="soft" icon="plus" onclick={add} label="Добавить" />
		</div>

		{#if items.length}
			<ul class="list">
				{#each items as item (item.id)}
					<li class:done={item.done}>
						<button class="check" onclick={() => trackerState.toggleGeneric(item.id)} aria-label="Отметить">
							{#if item.done}<UiIcon name="check" size={14} />{/if}
						</button>
						<span class="txt">{item.title}</span>
						<span class="time muted">{fmtT(item.time)}</span>
						<button class="del" onclick={() => trackerState.removeGeneric(item.id)} aria-label="Удалить">
							<UiIcon name="trash" size={14} />
						</button>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="muted empty">Пока пусто. Добавьте первую запись — она попадёт в дневник.</p>
		{/if}
	</UiCard>
{/if}

<style>
	.add-row {
		display: flex;
		gap: var(--sp-4);
		margin-bottom: var(--sp-5);
	}
	.add-row .input {
		flex: 1;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
	}
	li {
		display: flex;
		align-items: center;
		gap: var(--sp-4);
		padding: var(--sp-4) var(--sp-5);
		background: var(--card2);
		border-radius: var(--r-sm);
	}
	li.done .txt {
		text-decoration: line-through;
		color: var(--dim);
	}
	.check {
		width: 22px;
		height: 22px;
		border-radius: 7px;
		border: 1.5px solid var(--border);
		background: transparent;
		display: grid;
		place-items: center;
		color: var(--mint);
		flex-shrink: 0;
		cursor: pointer;
	}
	li.done .check {
		background: color-mix(in srgb, var(--mint) 18%, transparent);
		border-color: var(--mint);
	}
	.txt {
		flex: 1;
		font-size: var(--fs-md);
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.time {
		font-size: var(--fs-xs);
		flex-shrink: 0;
	}
	.del {
		background: none;
		border: none;
		color: var(--dim);
		padding: 0;
		cursor: pointer;
		flex-shrink: 0;
	}
	.empty {
		padding: var(--sp-3) 0;
	}
</style>
