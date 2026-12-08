<script>
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiChip from '$lib/svelte/ui/UiChip/index.js';
	import { trackerState, toastState } from '$lib/svelte/state/index.js';
	import { SYMPTOM } from '$lib/js/Db/index.js';
	import { eventDay, todayStr } from '$lib/js/Date/index.js';

	let { title = 'Симптомы', onSettings = null } = $props();

	const today = $derived(trackerState.db.symptoms.filter((s) => eventDay(s.time) === todayStr()));
	const shown = Object.entries(SYMPTOM);

	function add(type) {
		trackerState.addSymptom(type);
		toastState.push(`${SYMPTOM[type].label} — записано`, 'ok');
	}
</script>

<UiCard title={title} icon="warn" {onSettings}>
	{#snippet aside()}
		<span class="muted">Сегодня: {today.length}</span>
	{/snippet}

	<div class="grid2">
		{#each shown as [key, meta] (key)}
			<UiChip label={meta.label} tone={meta.color} full onclick={() => add(key)} />
		{/each}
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
</style>
