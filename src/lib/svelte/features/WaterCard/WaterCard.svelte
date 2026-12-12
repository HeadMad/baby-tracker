<script>
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import { trackerState, toastState, clockState } from '$lib/svelte/state/index.js';
	import { moduleInfo } from '$lib/js/Modules/index.js';

	let { title = 'Вода', cardId = '' } = $props();

	const goal = $derived(trackerState.settings.waterGoal);
	const count = $derived(trackerState.waterToday);
	const pct = $derived(Math.min(100, Math.round((count / goal) * 100)));

	/** Напоминание: прошло больше 2 часов с последнего стакана */
	const needWater = $derived.by(() => {
		const last = trackerState.settings.waterLastAt;
		if (!last) return false;
		return clockState.now - new Date(last).getTime() > 2 * 3600 * 1000;
	});

	function add(delta) {
		trackerState.waterAdd(delta);
		/* Отдельной записи в дневнике нет — откат это тот же счётчик на шаг назад */
		if (delta > 0) toastState.pushUndo('Стакан записан', () => trackerState.waterAdd(-delta));
	}
</script>

<UiCard title={title} icon="water" collapsible {cardId} info={moduleInfo('water')}>
	<div class="water-top">
		<span class="water-count mono">{count}<em>/{goal}</em></span>
		<span class="muted">стаканов</span>
	</div>

	<div class="bar" role="progressbar" aria-valuenow={count} aria-valuemin="0" aria-valuemax={goal}>
		<span class="bar-fill" style="width: {pct}%"></span>
	</div>

	{#if needWater}
		<p class="water-warn">Пора выпить стакан воды (прошло более 2 ч.)</p>
	{/if}

	<div class="water-actions">
		<button class="wbtn" onclick={() => add(-1)} aria-label="Минус стакан">−1</button>
		<button class="wbtn plus" onclick={() => add(1)}>+1 стакан</button>
	</div>
</UiCard>

<style>
	.water-top {
		display: flex;
		align-items: baseline;
		gap: var(--sp-4);
		margin-bottom: var(--sp-5);
	}
	.water-count {
		font-size: 32px;
		font-weight: 700;
		line-height: 1;
	}
	.water-count em {
		font-style: normal;
		font-size: var(--fs-md);
		color: var(--dim);
		font-weight: 600;
	}
	.bar {
		height: 8px;
		border-radius: var(--r-pill);
		background: var(--card2);
		overflow: hidden;
		margin-bottom: var(--sp-5);
	}
	.bar-fill {
		display: block;
		height: 100%;
		background: var(--info);
		border-radius: var(--r-pill);
		transition: width var(--dur-slow) var(--ease);
	}
	.water-warn {
		font-size: var(--fs-sm);
		color: var(--mint);
		font-weight: 600;
		margin-bottom: var(--sp-5);
	}
	.water-actions {
		display: flex;
		gap: var(--sp-5);
	}
	.wbtn {
		flex: 1;
		min-height: var(--tap);
		border-radius: var(--r-md);
		background: var(--card2);
		border: 1px solid var(--border);
		font-weight: 700;
		font-size: var(--fs-md);
		color: var(--text);
	}
	.wbtn.plus {
		flex: 2;
		background: var(--info-soft);
		border-color: var(--info);
		color: var(--info);
	}
</style>
