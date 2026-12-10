<script>
	/**
	 * RestlessnessCard — эпизоды беспокойства ребёнка.
	 *
	 * Одно касание по силе — одна запись на текущее время. Заметка необязательна:
	 * она попадает в ту же запись, если набрана до нажатия чипа. Разбор причин
	 * живёт в дневнике: к эпизоду подтягиваются еда родителя и лекарства за 12 ч до.
	 */
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiChip from '$lib/svelte/ui/UiChip/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import { trackerState, toastState } from '$lib/svelte/state/index.js';
	import { RESTLESS } from '$lib/js/Db/index.js';
	import { eventDay, fmtT, todayStr } from '$lib/js/Date/index.js';

	let { title = 'Беспокойство', cardId = '' } = $props();

	let note = $state('');

	const today = $derived(
		trackerState.db.restlessness
			.filter((r) => eventDay(r.time) === todayStr())
			.sort((a, b) => new Date(b.time) - new Date(a.time))
	);

	function add(level) {
		trackerState.addRestlessness({ level, note });
		note = '';
		toastState.push(`${RESTLESS[level].label} беспокойство — записано`, 'ok');
	}
</script>

<UiCard title={title} icon="warn" collapsible {cardId}>
	{#snippet aside()}
		<span class="muted">Сегодня: {today.length}</span>
	{/snippet}

	<div class="levels">
		{#each Object.entries(RESTLESS) as [key, meta] (key)}
			<UiChip label={meta.label} tone={meta.color} full onclick={() => add(key)} />
		{/each}
	</div>

	<div class="own">
		<input
			class="input"
			bind:value={note}
			placeholder="Что было — необязательно"
			maxlength="200"
			aria-label="Заметка к эпизоду"
		/>
	</div>

	{#if today.length}
		<ul class="list">
			{#each today as r (r.id)}
				<li class="row">
					<span class="row-time mono">{fmtT(r.time)}</span>
					<span class="row-level tone-{RESTLESS[r.level]?.color || 'info'}">{RESTLESS[r.level]?.label || 'Эпизод'}</span>
					{#if r.note}<span class="row-note">{r.note}</span>{/if}
					<button
						type="button"
						class="row-x"
						onclick={() => trackerState.removeRestlessness(r.id)}
						aria-label="Удалить эпизод"
					>
						<UiIcon name="x" size={14} />
					</button>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="muted empty">Сегодня эпизодов не было.</p>
	{/if}

	<p class="hint">
		В дневнике к эпизоду подтягиваются еда родителя и лекарства (мамы и малыша) за 12 часов до него —
		так видно возможные триггеры.
	</p>
</UiCard>

<style>
	.levels {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: var(--sp-4);
	}
	.own {
		display: flex;
		gap: var(--sp-4);
		margin-top: var(--sp-5);
	}
	.own .input {
		flex: 1;
	}
	.list {
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
		margin: var(--sp-5) 0 0;
		padding: 0;
		list-style: none;
	}
	.row {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		padding: var(--sp-2) var(--sp-3);
		border-radius: var(--r-sm);
		background: var(--card2);
	}
	.row-time {
		font-size: var(--fs-sm);
		font-weight: 700;
		color: var(--text);
	}
	.row-level {
		font-size: var(--fs-xs);
		font-weight: 700;
	}
	.tone-info {
		color: var(--info);
	}
	.tone-lav {
		color: var(--lav);
	}
	.tone-danger {
		color: var(--danger);
	}
	.row-note {
		font-size: var(--fs-xs);
		color: var(--dim);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.row-x {
		margin-left: auto;
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		flex-shrink: 0;
		padding: 0;
		background: transparent;
		border: none;
		border-radius: 50%;
		color: var(--dim);
		cursor: pointer;
	}
	.row-x:hover {
		color: var(--danger);
		background: var(--card);
	}
	.empty {
		margin: var(--sp-5) 0 0;
		text-align: center;
	}
</style>
