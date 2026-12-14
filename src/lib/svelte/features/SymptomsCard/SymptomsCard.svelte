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
	import { moduleInfo } from '$lib/js/Modules/index.js';
	import { eventDay, todayStr } from '$lib/js/Date/index.js';

	let { title = 'Симптомы', cardId = '' } = $props();

	const today = $derived(trackerState.db.symptoms.filter((s) => eventDay(s.time) === todayStr()));
	const shown = Object.entries(SYMPTOM);
	/** Свои названия, сохранённые в общий список */
	const saved = $derived(trackerState.db.settings.customSymptoms ?? []);

	/** Черновик формы; 40 символов — тот же предел, что в addSymptom */
	let draft = $state('');
	let formOpen = $state(false);
	/** Имя, которое убираем: шторка подтверждения держит его, чтобы вопрос был про конкретную кнопку */
	let removeName = $state('');
	let removeOpen = $state(false);
	const exists = (name) =>
		saved.some((v) => v.toLowerCase() === String(name || '').trim().toLowerCase());

	function add(type) {
		const id = trackerState.addSymptom(type);
		if (!id) return;
		toastState.pushUndo(`${SYMPTOM[type].label} — записано`, () => trackerState.removeRecord('symptoms', id));
	}

	function addSaved(name) {
		const id = trackerState.addSymptom('custom', name);
		if (!id) return;
		toastState.pushUndo(`${name} — записано`, () => trackerState.removeRecord('symptoms', id));
	}

	/** Пустая форма: единственное поле — название */
	function openForm() {
		draft = '';
		formOpen = true;
	}

	/**
	 * Форма только пополняет список симптомов. Записи в дневнике здесь нет намеренно:
	 * её делает отдельное нажатие по кнопке симптома — случайный символ в поле
	 * не должен оставлять след в истории.
	 */
	function saveOwn() {
		const text = draft.trim();
		if (!text) return;
		if (exists(text)) {
			toastState.push('Такой симптом уже есть в списке', 'warn');
			return;
		}
		trackerState.addCustomSymptom(text);
		toastState.push(`«${text}» — добавлен в список`, 'ok');
		draft = '';
		formOpen = false;
	}

	/* Крестик стоит вплотную к кнопке записи, поэтому удаление — только через подтверждение */
	function askForget(name) {
		removeName = name;
		removeOpen = true;
	}

	function forget() {
		const name = removeName;
		removeName = '';
		removeOpen = false;
		if (!name) return;
		trackerState.removeCustomSymptom(name);
		toastState.push(`«${name}» убран из списка`, 'info');
	}
</script>

<UiCard title={title} icon="warn" collapsible {cardId} info={moduleInfo('symptoms')}>
	{#snippet aside()}
		<a class="today-link muted" href={`${base}/diary/?c=symptoms`}>Сегодня: {today.length}</a>
	{/snippet}

	<div class="grid2">
		{#each shown as [key, meta] (key)}
			<UiChip label={meta.label} tone={meta.color} full onclick={() => add(key)} />
		{/each}
	</div>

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
					onclick={() => askForget(name)}
					aria-label={`Убрать «${name}» из списка`}
					title="Убрать из списка"
					type="button"
				>
					<UiIcon name="x" size={13} />
				</button>
			</div>
		{/each}
		<!-- Свой симптом: тот же размер, что у чипов выше, но оформлен как действие —
		     пунктирная обводка и «+ Свой» вместо названия. Ввод открывается в шторке -->
		<button class="add-chip" type="button" onclick={openForm}>
			<UiIcon name="plus" size={14} />
			<span>Свой</span>
		</button>
	</div>

	<!-- Подтверждение удаления: крестик маленький и стоит рядом с кнопкой записи,
	     случайный тап не должен убирать симптом из списка -->
	<UiSheet
		bind:open={removeOpen}
		title="Убрать из списка?"
		description="Кнопка исчезнет из карточки, записи в дневнике останутся"
		onclose={() => (removeName = '')}
	>
		<p class="confirm-txt">«{removeName}»</p>
		{#snippet footer()}
			<div class="actions">
				<UiButton variant="ghost" onclick={() => (removeOpen = false)}>Отмена</UiButton>
				<UiButton variant="danger" icon="trash" onclick={forget}>Убрать</UiButton>
			</div>
		{/snippet}
	</UiSheet>
</UiCard>

<UiSheet
	bind:open={formOpen}
	title="Новый симптом"
	description="Появится кнопкой в списке — отметите его отдельным нажатием"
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
		align-items: stretch;
		gap: var(--sp-4);
		margin-top: var(--sp-5);
	}
	/* «+ Свой» — не чип-значение, а действие: тот же размер, пунктирная обводка и цвет
	   акцента, чтобы ряд своих симптомов читался как список + одна кнопка в конце */
	.add-chip {
		display: inline-flex;
		align-items: center;
		gap: var(--sp-2);
		min-height: 36px;
		padding: 0 var(--btn-px-sm);
		border-radius: var(--r-md);
		border: 1px dashed color-mix(in srgb, var(--accent) 55%, var(--border));
		background: transparent;
		color: var(--accent);
		font-size: var(--fs-sm);
		font-weight: 600;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
	}
	.add-chip:active {
		background: var(--accent-soft);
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
	.confirm-txt {
		font-size: var(--fs-md);
		overflow-wrap: anywhere;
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
