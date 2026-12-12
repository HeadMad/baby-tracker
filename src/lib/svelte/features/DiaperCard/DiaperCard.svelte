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
	import { todayStr, eventDay, fmtT } from '$lib/js/Date/index.js';
	import { fmtDur } from '$lib/js/Format/index.js';

	let { title = 'Подгузник', cardId = '' } = $props();

	/* Порог «слишком часто»: две смены подряд за пять минут обычно означают промах пальцем */
	const SOON = 5 * 60 * 1000;

	/** Выбранный тип, пока открыта шторка; null — шторка закрыта */
	let pending = $state(null);
	/** Консистентность: нужна только грязному и смешанному */
	let consistency = $state(null);

	const todayCount = $derived(trackerState.db.diapers.filter((d) => eventDay(d.time) === todayStr()).length);

	const last = $derived(trackerState.lastDiaper());
	/* Считаем от clockState.now, а не от Date.now в момент рендера: карточка остаётся
	   живой и предупреждение не «зависает» на старом значении */
	const sinceLast = $derived(last ? clockState.now - new Date(last.time).getTime() : Infinity);
	const tooSoon = $derived(sinceLast < SOON);
	/* fmtDur округляет до минут: «0 мин назад» читалось бы как ошибка */
	const sinceText = $derived(sinceLast < 60000 ? 'меньше минуты' : fmtDur(sinceLast));

	const needsConsistency = $derived(pending === 'poo' || pending === 'mixed');
	const canSave = $derived(!!pending && (!needsConsistency || !!consistency));

	function pick(type) {
		consistency = null;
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
		const id = trackerState.addDiaper(type, cons);
		toastState.pushUndo(`${label} — записано`, () => trackerState.removeRecord('diapers', id));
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
		? `Прошлая смена в ${fmtT(last.time)} — ${sinceText} назад. Это точно новый подгузник?`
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
	/* Отмена и Записать — на одной строке, поровну ширины */
	.actions {
		display: flex;
		gap: var(--sp-4);
	}
	.actions :global(.btn) {
		flex: 1;
	}
</style>
