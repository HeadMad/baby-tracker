<script>
	import { base } from '$app/paths';
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiChip from '$lib/svelte/ui/UiChip/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiSheet from '$lib/svelte/ui/UiSheet/index.js';
	import { trackerState, toastState } from '$lib/svelte/state/index.js';
	import { DIAPER, CONSISTENCY } from '$lib/js/Db/index.js';
	import { todayStr, eventDay } from '$lib/js/Date/index.js';

	let { title = 'Подгузник', cardId = '' } = $props();

	let pending = $state(null);

	const todayCount = $derived(trackerState.db.diapers.filter((d) => eventDay(d.time) === todayStr()).length);

	function pick(type) {
		if (type === 'pee') {
			trackerState.addDiaper(type, null);
			toastState.push('Мокрый подгузник записан', 'ok');
			return;
		}
		pending = type;
	}

	function chooseConsistency(key) {
		trackerState.addDiaper(pending, key);
		toastState.push(`${DIAPER[pending].label} · ${CONSISTENCY[key].label} — записано`, 'ok');
		pending = null;
	}
</script>

<UiCard title={title} icon="diaper" collapsible {cardId}>
	{#snippet aside()}
		<a class="today-link muted" href={`${base}/diary/?c=diapers`}>Сегодня: {todayCount}</a>
	{/snippet}

	<div class="grid3">
		{#each Object.entries(DIAPER) as [key, meta] (key)}
			<UiChip label={meta.label} tone={meta.color} full onclick={() => pick(key)} />
		{/each}
	</div>
	<p class="hint">Выберите тип — время фиксируется автоматически.</p>
</UiCard>

<UiSheet open={!!pending} onclose={() => (pending = null)} title="Консистенция и цвет">
	<div class="cons">
		{#each Object.entries(CONSISTENCY) as [key, meta] (key)}
			<UiChip label={meta.label} tone={meta.color} full onclick={() => chooseConsistency(key)} />
		{/each}
	</div>
	{#snippet footer()}
		<UiButton variant="ghost" block onclick={() => (pending = null)}>Отмена</UiButton>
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
	.cons {
		display: flex;
		flex-direction: column;
		gap: var(--sp-4);
	}
</style>
