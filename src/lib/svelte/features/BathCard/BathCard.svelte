<script>
	import { base } from '$app/paths';
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiTimer from '$lib/svelte/ui/UiTimer/index.js';
	import { trackerState, toastState } from '$lib/svelte/state/index.js';
	import { eventDay, fmtT, todayStr } from '$lib/js/Date/index.js';
	import { fmtDur } from '$lib/js/Format/index.js';
	import { moduleInfo } from '$lib/js/Modules/index.js';

	let { title = 'Купание', cardId = '' } = $props();

	const active = $derived(trackerState.activeBath);
	const todayList = $derived(trackerState.db.baths.filter((b) => eventDay(b.start) === todayStr()));
	const lastBath = $derived(todayList[todayList.length - 1] || null);

	function toggle() {
		if (active) {
			const id = trackerState.bathStop();
			toastState.pushUndo('Купание сохранено', () => trackerState.removeRecord('baths', id));
		} else {
			trackerState.bathStart();
			toastState.push('Купание началось', 'ok');
		}
	}
</script>

<UiCard title={title} icon="bath" collapsible {cardId} info={moduleInfo('bath')}>
	{#snippet aside()}
		<a class="today-link muted" href={`${base}/diary/?c=baths`}>Сегодня: {todayList.length}</a>
	{/snippet}

	{#if active}
		<div class="bath-active">
			<UiTimer start={active.start} size={30} />
			<span class="muted">начали в {fmtT(active.start)}</span>
		</div>
	{:else if lastBath}
		<p class="muted last">
			Последнее: {fmtT(lastBath.start)}{#if lastBath.end}
				· {fmtDur(new Date(lastBath.end) - new Date(lastBath.start))}{/if}
		</p>
	{:else}
		<p class="muted last">Купание ещё не отмечено сегодня.</p>
	{/if}

	<UiButton variant={active ? 'primary' : 'ghost'} icon={active ? 'stop' : 'play'} block small onclick={toggle}>
		{active ? 'Закончить купание' : 'Начать купание'}
	</UiButton>

</UiCard>

<style>
	/* «Сегодня: N» — ссылка в дневник с фильтром этой коллекции */
	.today-link {
		text-decoration: none;
	}
	.today-link:hover {
		color: var(--text);
	}
	.bath-active {
		display: flex;
		flex-direction: column;
		gap: 2px;
		margin-bottom: var(--sp-6);
	}
	.last {
		margin-bottom: var(--sp-6);
	}
</style>
