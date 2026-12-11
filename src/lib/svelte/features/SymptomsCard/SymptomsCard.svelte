<script>
	/**
	 * SymptomsCard — быстрые отметки симптомов.
	 *
	 * Справочник закрытый (четыре пункта), но жизнь шире: свой симптом вводится в поле
	 * и подтверждается в модалке. Там же предлагается сохранить его в общий список —
	 * тогда он становится чипом с крестиком: тап по названию записывает симптом,
	 * крестик убирает название из списка (записи в дневнике при этом остаются).
	 *
	 * Список лежит в db.settings.customSymptoms, а сама запись — обычный symptoms
	 * с type: 'custom' и названием в label, поэтому её понимают и лента, и отчёт врачу.
	 */
	import { base } from '$app/paths';
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiChip from '$lib/svelte/ui/UiChip/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiSheet from '$lib/svelte/ui/UiSheet/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiSwitch from '$lib/svelte/ui/UiSwitch/index.js';
	import { trackerState, toastState } from '$lib/svelte/state/index.js';
	import { SYMPTOM } from '$lib/js/Db/index.js';
	import { eventDay, todayStr } from '$lib/js/Date/index.js';

	let { title = 'Симптомы', cardId = '' } = $props();

	const today = $derived(trackerState.db.symptoms.filter((s) => eventDay(s.time) === todayStr()));
	const shown = Object.entries(SYMPTOM);
	/** Свои названия, сохранённые в общий список */
	const saved = $derived(trackerState.db.settings.customSymptoms ?? []);

	/** Свой симптом; 40 символов — тот же предел, что в addSymptom */
	let draft = $state('');
	let modalOpen = $state(false);
	let keep = $state(true);

	const exists = (name) =>
		saved.some((v) => v.toLowerCase() === String(name || '').trim().toLowerCase());

	function add(type) {
		trackerState.addSymptom(type);
		toastState.push(`${SYMPTOM[type].label} — записано`, 'ok');
	}

	function addSaved(name) {
		if (!trackerState.addSymptom('custom', name)) return;
		toastState.push(`${name} — записано`, 'ok');
	}

	/** Из поля ввода — в модалку: там решаем, сохранять ли название в общий список */
	function openOwn() {
		const text = draft.trim();
		if (!text) return;
		keep = !exists(text);
		modalOpen = true;
	}

	function saveOwn() {
		const text = draft.trim();
		if (!text) return;
		trackerState.addSymptom('custom', text);
		if (keep && !exists(text)) trackerState.addCustomSymptom(text);
		toastState.push(`${text} — записано`, 'ok');
		draft = '';
		modalOpen = false;
	}

	function forget(name) {
		trackerState.removeCustomSymptom(name);
		toastState.push(`«${name}» убран из списка`, 'info');
	}
</script>

<UiCard title={title} icon="warn" collapsible {cardId}>
	{#snippet aside()}
		<a class="today-link muted" href={`${base}/diary/?c=symptoms`}>Сегодня: {today.length}</a>
	{/snippet}

	<div class="grid2">
		{#each shown as [key, meta] (key)}
			<UiChip label={meta.label} tone={meta.color} full onclick={() => add(key)} />
		{/each}
	</div>

	{#if saved.length}
		<div class="saved">
			{#each saved as name (name)}
				<div class="own-chip">
					<button
						class="own-pick"
						onclick={() => addSaved(name)}
						title="Отметить симптом"
						type="button"
					>
						{name}
					</button>
					<button
						class="own-x"
						onclick={() => forget(name)}
						aria-label={`Убрать «${name}» из списка`}
						title="Убрать из списка"
						type="button"
					>
						<UiIcon name="x" size={13} />
					</button>
				</div>
			{/each}
		</div>
	{/if}

	<div class="own">
		<input
			class="input"
			bind:value={draft}
			placeholder="Свой симптом"
			maxlength="40"
			aria-label="Свой симптом"
			onkeydown={(e) => e.key === 'Enter' && openOwn()}
		/>
		<button class="add" onclick={openOwn} disabled={!draft.trim()} aria-label="Записать симптом" type="button">
			<UiIcon name="plus" size={18} />
		</button>
	</div>
	<p class="hint">
		В дневнике к симптому автоматически подтягивается еда родителя и лекарства (родителя и ребёнка) за 2–12
		часов до него.
	</p>
</UiCard>

<UiSheet
	bind:open={modalOpen}
	title="Свой симптом"
	description="Записывается сейчас — время подставится автоматически"
	onclose={() => (modalOpen = false)}
>
	<div class="form">
		<input
			class="input"
			bind:value={draft}
			placeholder="Например, икота"
			maxlength="40"
			aria-label="Название симптома"
		/>
		{#if exists(draft)}
			<p class="hint muted">Этот симптом уже есть в списке — он останется чипом на карточке.</p>
		{:else}
			<UiSwitch bind:checked={keep} label="Добавить в общий список" hint="Появится чипом — отметка одним касанием" />
		{/if}
	</div>

	{#snippet footer()}
		<div class="actions">
			<UiButton variant="ghost" onclick={() => (modalOpen = false)}>Отмена</UiButton>
			<UiButton variant="primary" onclick={saveOwn}>Записать</UiButton>
		</div>
	{/snippet}
</UiSheet>

<style>
	.grid2 {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--sp-4);
	}
	/* Свои симптомы: тап по названию — отметить, крестик — убрать из списка */
	.saved {
		display: flex;
		flex-wrap: wrap;
		gap: var(--sp-4);
		margin-top: var(--sp-5);
	}
	.own-chip {
		display: inline-flex;
		align-items: stretch;
		border-radius: var(--r-md);
		border: 1px solid var(--border);
		background: var(--card2);
		overflow: hidden;
	}
	.own-pick {
		padding: 0 var(--sp-5);
		min-height: 36px;
		font-size: var(--fs-sm);
		font-weight: 600;
		color: var(--text);
		cursor: pointer;
	}
	.own-pick:active {
		background: var(--accent-soft);
	}
	.own-x {
		display: grid;
		place-items: center;
		width: 30px;
		border-left: 1px solid var(--border);
		color: var(--dim);
		cursor: pointer;
	}
	.own-x:hover {
		color: var(--danger);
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
	.add:disabled {
		opacity: 0.5;
		cursor: default;
	}
	.form {
		display: flex;
		flex-direction: column;
		gap: var(--sp-5);
	}
	.hint {
		font-size: var(--fs-xs);
		line-height: 1.4;
		margin-top: var(--sp-4);
	}
	.form .hint {
		margin-top: 0;
	}
	.today-link {
		text-decoration: none;
	}
	.today-link:hover {
		color: var(--text);
	}
	/* Отмена и Записать — на одной строке, поровну ширины */
	.actions {
		display: flex;
		gap: var(--sp-4);
	}
	.actions :global(.btn) {
		flex: 1;
	}
</style>
