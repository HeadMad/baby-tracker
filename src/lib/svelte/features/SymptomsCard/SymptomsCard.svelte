<script>
	/**
	 * SymptomsCard — быстрые отметки симптомов.
	 *
	 * Справочник закрытый, но жизнь шире четырёх пунктов: ниже сетки есть поле
	 * для своего симптома. Такой симптом сохраняется с type: 'custom' и своим
	 * названием в label — его понимают и лента, и отчёт врачу (symptomMeta).
	 */
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiChip from '$lib/svelte/ui/UiChip/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import { trackerState, toastState } from '$lib/svelte/state/index.js';
	import { SYMPTOM } from '$lib/js/Db/index.js';
	import { eventDay, todayStr } from '$lib/js/Date/index.js';

	let { title = 'Симптомы', cardId = '' } = $props();

	const today = $derived(trackerState.db.symptoms.filter((s) => eventDay(s.time) === todayStr()));
	const shown = Object.entries(SYMPTOM);

	/** Введённый вручную симптом; 40 символов — тот же предел, что в addSymptom */
	let draft = $state('');

	function add(type) {
		trackerState.addSymptom(type);
		toastState.push(`${SYMPTOM[type].label} — записано`, 'ok');
	}

	function addCustom() {
		const text = draft.trim();
		if (!text) return;
		if (!trackerState.addSymptom('custom', text)) return;
		draft = '';
		toastState.push(`${text} — записано`, 'ok');
	}
</script>

<UiCard title={title} icon="warn" collapsible {cardId}>
	{#snippet aside()}
		<span class="muted">Сегодня: {today.length}</span>
	{/snippet}

	<div class="grid2">
		{#each shown as [key, meta] (key)}
			<UiChip label={meta.label} tone={meta.color} full onclick={() => add(key)} />
		{/each}
	</div>

	<div class="own">
		<input
			class="input"
			bind:value={draft}
			placeholder="Свой симптом"
			maxlength="40"
			aria-label="Свой симптом"
			onkeydown={(e) => e.key === 'Enter' && addCustom()}
		/>
		<button class="add" onclick={addCustom} disabled={!draft.trim()} aria-label="Записать симптом" type="button">
			<UiIcon name="plus" size={18} />
		</button>
	</div>
	<p class="hint">
		В дневнике к симптому автоматически подтягивается еда родителя и лекарства (родителя и ребёнка) за 2–12
		часов до него.
	</p>
</UiCard>

<style>
	.grid2 {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--sp-4);
	}
	.own {
		display: flex;
		gap: var(--sp-4);
		margin-top: var(--sp-5);
	}
	.own .input {
		flex: 1;
		min-width: 0;
	}
	.add {
		width: var(--tap);
		height: var(--tap);
		flex-shrink: 0;
		border-radius: var(--r-md);
		display: grid;
		place-items: center;
		background: var(--accent-soft);
		border: 1px solid var(--border);
		color: var(--accent);
		cursor: pointer;
	}
	/* Пустое поле — кнопка не притворяется рабочей */
	.add:disabled {
		background: transparent;
		color: var(--dim);
		opacity: 0.5;
		cursor: default;
	}
</style>
