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
	/** Имя, которое убираем: шторка подтверждения держит его, чтобы вопрос был про конкретную кнопку */
	let removeName = $state('');
	let removeOpen = $state(false);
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
						onclick={() => askForget(name)}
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

	<!-- Свой симптом: кнопка в цвете симптомов (обводка и текст цветом, фон — его же
	     полупрозрачная заливка), ввод — в шторке. Отступ сверху отделяет её от сетки -->
	<div class="add">
		<UiChip label="Добавить симптом" icon="plus" full active onclick={openForm} />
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
	<p class="hint">
		В дневнике к симптому автоматически подтягивается еда родителя и лекарства (родителя и ребёнка) за 2–12
		часов до него.
	</p>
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
	/* Кнопка своего симптома отделена от сетки готовых: зазор сетки 8px, здесь 16px —
	   действие «добавить» не сливается с готовыми симптомами */
	.add {
		margin-top: var(--sp-8);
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
