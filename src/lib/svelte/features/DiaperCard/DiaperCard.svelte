<script>
	/**
	 * DiaperCard — модуль «Подгузник».
	 *
	 * Раньше «Мокрый» улетал в дневник сразу по тапу: промахнуться пальцем было достаточно,
	 * чтобы получить лишнюю запись, которую потом никто не ищет. Теперь любая смена — через
	 * боттом-шит с явными «Отмена» / «Записать».
	 *
	 * Если с прошлого подгузника прошло меньше пяти минут, шторка предупреждает: скорее всего
	 * это повторное нажатие, а не новая смена. Это предупреждение, а не запрет — бывает, что
	 * подгузник правда меняют дважды подряд.
	 *
	 * После записи тост даёт «Отмену» на пять секунд: запись уже есть в дневнике, но убрать её
	 * можно, не заходя в ленту.
	 */
	import { base } from '$app/paths';
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiChip from '$lib/svelte/ui/UiChip/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiSheet from '$lib/svelte/ui/UiSheet/index.js';
	import { trackerState, toastState, clockState } from '$lib/svelte/state/index.js';
	import { DIAPER, CONSISTENCY } from '$lib/js/Db/index.js';
	import { moduleInfo } from '$lib/js/Modules/index.js';
	import { todayStr, eventDay, fmtT, toIso, dateRu, dateToStr } from '$lib/js/Date/index.js';
	import { fmtDur } from '$lib/js/Format/index.js';

	let { title = 'Подгузник', cardId = '' } = $props();

	/* Порог «слишком часто»: две смены подряд за пять минут обычно означают промах пальцем */
	const SOON = 5 * 60 * 1000;

	/** Выбранный тип, пока открыта шторка; null — шторка закрыта */
	let pending = $state(null);
	/** Консистентность: нужна только грязному и смешанному */
	let consistency = $state(null);
	/** Момент смены в нативном `datetime-local`: 'YYYY-MM-DDTHH:MM'. Секунды полю не нужны */
	let when = $state('');

	/** Текущий момент для поля — ровно в том виде, в каком его ждёт `datetime-local` */
	const nowLocal = () => `${dateToStr(new Date())}T${fmtT(Date.now())}`;

	/** Момент из поля; null — пусто или битая дата (тогда сохранять нечего) */
	function whenToMs(v) {
		if (!v) return null;
		const iso = toIso(v.slice(0, 10), v.slice(11, 16));
		const ms = iso ? new Date(iso).getTime() : NaN;
		return Number.isFinite(ms) ? ms : null;
	}

	const todayCount = $derived(trackerState.db.diapers.filter((d) => eventDay(d.time) === todayStr()).length);

	const last = $derived(trackerState.lastDiaper());
	/* Считаем от clockState.now, а не от Date.now в момент рендера: карточка остаётся
	   живой и предупреждение не «зависает» на старом значении */
	const whenMs = $derived(whenToMs(when));
	/* Минута форы: поле показывает время без секунд, и «сейчас» не должно считаться будущим */
	const future = $derived(whenMs !== null && whenMs > clockState.now + 60000);
	/* Как только время правят, «слишком часто» считается от выбранного момента, а не от «сейчас»:
	   пропущенная вчерашняя смена — это не дубль, предупреждать не о чем */
	const gapToLast = $derived(last && whenMs !== null ? whenMs - new Date(last.time).getTime() : Infinity);
	const tooSoon = $derived(gapToLast >= 0 && gapToLast < SOON);
	/* fmtDur округляет до минут: «0 мин» между сменами читалось бы как ошибка */
	const sinceText = $derived(tooSoon ? (gapToLast < 60000 ? 'меньше минуты' : fmtDur(gapToLast)) : '');

	const needsConsistency = $derived(pending === 'poo' || pending === 'mixed');
	const canSave = $derived(!!pending && (!needsConsistency || !!consistency) && whenMs !== null && !future);

	/** Подсказка под полем: куда уйдёт запись и не выбрано ли будущее */
	const whenNote = $derived(
		future
			? 'Время ещё не наступило — выберите прошедшее'
			: when && when.slice(0, 10) !== todayStr()
				? `Запись уйдёт в дневник за ${dateRu(when.slice(0, 10))}`
				: ''
	);

	function pick(type) {
		consistency = null;
		/* Поле всегда открывается на «сейчас»: обычно меняют подгузник только что, а если
		   запись пропущена — значение правят на нужное */
		when = nowLocal();
		pending = type;
	}

	function close() {
		pending = null;
		consistency = null;
	}

	function save() {
		if (!canSave) return;
		const type = pending;
		const cons = needsConsistency ? consistency : null;
		const label = cons ? `${DIAPER[type].label} · ${CONSISTENCY[cons].label}` : DIAPER[type].label;
		/* Время из поля, а не «сейчас»: так вносят пропущенную смену */
		const iso = toIso(when.slice(0, 10), when.slice(11, 16));
		const id = trackerState.addDiaper(type, cons, iso);
		/* Задним числом — называем в тосте момент: иначе непонятно, та ли это запись */
		const backdated = Math.abs(new Date(iso).getTime() - Date.now()) > 60000;
		const at = backdated ? ` на ${fmtT(iso)}` : '';
		toastState.pushUndo(`${label} — записано${at}`, () => trackerState.removeRecord('diapers', id));
		close();
	}
</script>

<UiCard title={title} icon="diaper" collapsible {cardId} info={moduleInfo('diaper')}>
	{#snippet aside()}
		<a class="today-link muted" href={`${base}/diary/?c=diapers`}>Сегодня: {todayCount}</a>
	{/snippet}

	<div class="grid3">
		{#each Object.entries(DIAPER) as [key, meta] (key)}
			<UiChip label={meta.label} tone={meta.color} full onclick={() => pick(key)} />
		{/each}
	</div>
</UiCard>

<UiSheet
	open={!!pending}
	onclose={close}
	title={pending ? `Подгузник · ${DIAPER[pending].label}` : 'Подгузник'}
	description={tooSoon && pending
		? `Прошлая смена в ${fmtT(last.time)} — между сменами ${sinceText}. Это точно новый подгузник?`
		: ''}
>
	{#if needsConsistency}
		<p class="sheet-label muted">Стул</p>
		<div class="cons">
			{#each Object.entries(CONSISTENCY) as [key, meta] (key)}
				<UiChip label={meta.label} tone={meta.color} full active={consistency === key} onclick={() => (consistency = key)} />
			{/each}
		</div>
	{/if}

	{#snippet footer()}
		<!-- Время смены — над кнопками: видно, что именно запишется, и можно поправить на пропущенное -->
		<div class="when-block">
			<label class="when-label muted" for="diaper-when">Дата и время</label>
			<input
				id="diaper-when"
				class="input when-input"
				type="datetime-local"
				bind:value={when}
				aria-label="Дата и время смены подгузника"
				aria-describedby={whenNote ? 'diaper-when-note' : undefined}
			/>
			{#if whenNote}
				<p id="diaper-when-note" class="when-note">{whenNote}</p>
			{/if}
		</div>

		<div class="actions">
			<UiButton variant="ghost" onclick={close}>Отмена</UiButton>
			<UiButton variant="primary" icon="check" disabled={!canSave} onclick={save}>Записать</UiButton>
		</div>
	{/snippet}
</UiSheet>

<style>
	/* «Сегодня: N» — ссылка в дневник с фильтром этой коллекции */
	.today-link {
		text-decoration: none;
	}
	.today-link:hover {
		color: var(--text);
	}
	.grid3 {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: var(--sp-4);
	}
	.sheet-label {
		margin-bottom: var(--sp-4);
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.6px;
		font-size: var(--fs-xs);
	}
	.cons {
		display: flex;
		flex-direction: column;
		gap: var(--sp-4);
	}
	/* Поле времени: подпись сверху, подсказка снизу — как остальные поля в шторках */
	.when-block {
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
	}
	.when-label {
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.6px;
		font-size: var(--fs-xs);
	}
	.when-input {
		padding: 0 var(--sp-5) 0 var(--sp-6);
		font-variant-numeric: tabular-nums;
	}
	.when-input::-webkit-calendar-picker-indicator {
		margin-left: var(--sp-3);
		padding: var(--sp-2);
		margin-right: calc(-1 * var(--sp-2));
		border-radius: var(--r-sm);
		opacity: 0.55;
		cursor: pointer;
	}
	.when-input::-webkit-calendar-picker-indicator:hover {
		opacity: 0.9;
	}
	.when-note {
		font-size: var(--fs-xs);
		color: var(--dim);
		line-height: 1.3;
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
