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
	import { trackerState, toastState } from '$lib/svelte/state/index.js';
	import { SYMPTOM } from '$lib/js/Db/index.js';
	import { eventDay, todayStr } from '$lib/js/Date/index.js';

	let { title = 'Симптомы', cardId = '' } = $props();

	const today = $derived(trackerState.db.symptoms.filter((s) => eventDay(s.time) === todayStr()));
	const shown = Object.entries(SYMPTOM);
	/** Свои названия, сохранённые в общий список */
	const saved = $derived(trackerState.db.settings.customSymptoms ?? []);

	/** Черновик формы; 40 символов — тот же предел, что в addSymptom */
	let draft = $state('');
	let formOpen = $state(false);
	/** Класть ли название в общий список (первый чекбокс формы) */
	let keep = $state(true);
	/** Писать ли запись в дневник. Галочка неактивна, но выбор хранится в настройках
	   и переживает перезагрузку: когда отключать запись станет можно, он уже будет учтён */
	const diaryRecord = $derived(trackerState.db.settings.symptomDiaryRecord !== false);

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

	/** Пустая форма: имя вводится уже в шторке, галочки — по умолчанию */
	function openForm() {
		draft = '';
		keep = true;
		formOpen = true;
	}

	function saveOwn() {
		const text = draft.trim();
		if (!text) return;
		if (diaryRecord) trackerState.addSymptom('custom', text);
		if (keep && !exists(text)) trackerState.addCustomSymptom(text);
		/* Выбор галочки про дневник фиксируем в настройках: значение переживёт перезагрузку */
		trackerState.patchSettings({ symptomDiaryRecord: diaryRecord });
		toastState.push(
			diaryRecord ? `${text} — записано` : `«${text}» — добавлен в список`,
			'ok'
		);
		draft = '';
		formOpen = false;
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

	<!-- Свой симптом: одна кнопка, ввод и галочки — в шторке -->
	<button class="add-own" onclick={openForm} type="button">
		<UiIcon name="plus" size={16} />Добавить симптом
	</button>
	<p class="hint">
		В дневнике к симптому автоматически подтягивается еда родителя и лекарства (родителя и ребёнка) за 2–12
		часов до него.
	</p>
</UiCard>

<UiSheet
	bind:open={formOpen}
	title="Новый симптом"
	description="Запишется сейчас — время подставится автоматически"
	onclose={() => (formOpen = false)}
>
	<div class="form">
		<!-- Название: единственное обязательное поле формы -->
		<input
			class="input"
			bind:value={draft}
			placeholder="Например, икота"
			maxlength="40"
			aria-label="Название симптома"
			onkeydown={(e) => e.key === 'Enter' && saveOwn()}
		/>

		<div class="opt">
			<UiCheck
				checked={keep}
				onChange={(v) => (keep = v)}
				label="Добавить в список симптомов"
			/>
			<button class="opt-txt" type="button" onclick={() => (keep = !keep)}>
				Добавить в список симптомов
			</button>
		</div>

		<!-- Пока запись в дневнике обязательна, поэтому галочка неактивна. Значение читается
		     из настроек и пишется обратно при сохранении — выбор не теряется -->
		<div class="opt">
			<UiCheck checked={diaryRecord} disabled label="Добавить запись в дневнике" />
			<span class="opt-txt dim">Добавить запись в дневнике</span>
		</div>

		{#if exists(draft)}
			<p class="hint muted">Такой симптом уже есть в списке — вторым чипом он не появится.</p>
		{/if}
	</div>

	{#snippet footer()}
		<div class="actions">
			<UiButton variant="ghost" onclick={() => (formOpen = false)}>Отмена</UiButton>
			<UiButton variant="primary" onclick={saveOwn}>Сохранить</UiButton>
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
	/* Свой симптом: одна кнопка на всю ширину вместо поля с «+» — ввод ушёл в шторку */
	.add-own {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--sp-2);
		width: 100%;
		min-height: var(--tap);
		margin-top: var(--sp-5);
		border-radius: var(--r-md);
		background: var(--accent-soft);
		border: 1px solid var(--border);
		color: var(--accent);
		font-size: var(--fs-sm);
		font-weight: 600;
		cursor: pointer;
	}
	.add-own:active {
		background: var(--card2);
	}
	/* Строка формы: чекбокс + подпись, по которой тоже можно кликнуть */
	.opt {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
	}
	.opt-txt {
		padding: 0;
		border: none;
		background: none;
		font-family: inherit;
		font-size: var(--fs-sm);
		font-weight: 500;
		color: var(--text);
		text-align: left;
		cursor: pointer;
	}
	.opt-txt.dim {
		color: var(--dim);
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
