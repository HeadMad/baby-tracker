<script>
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiTimer from '$lib/svelte/ui/UiTimer/index.js';
	import { trackerState, toastState, clockState } from '$lib/svelte/state/index.js';
	import { fmtT } from '$lib/js/Date/index.js';
	import { moduleInfo } from '$lib/js/Modules/index.js';

	let { title = 'Сон', cardId = '' } = $props();

	const active = $derived(trackerState.activeSleep);

	/** Последнее завершённое пробуждение — чтобы показать, сколько малыш уже бодрствует */
	const lastWake = $derived(
		[...trackerState.db.sleep].filter((s) => s.end).sort((a, b) => new Date(b.end) - new Date(a.end))[0] || null
	);

	const awakeFor = $derived(lastWake ? Math.max(0, clockState.now - new Date(lastWake.end).getTime()) : 0);

	function toggle() {
		if (active) {
			const id = trackerState.sleepStop();
			/* Запись уже в дневнике: пять секунд, чтобы отменить случайный «Проснулся» */
			toastState.pushUndo('Сон записан', () => trackerState.removeRecord('sleep', id));
		} else {
			trackerState.sleepStart();
			toastState.push('Малыш уложен — таймер пошёл', 'ok');
		}
	}
</script>

<UiCard title={title} icon="moon" collapsible {cardId} info={moduleInfo('sleep')}>
	<div class="sleep-row">
		<div class="sleep-state">
			<span class="state-label" class:asleep={!!active}>
				{active ? 'Спит' : 'Бодрствует'}
			</span>
			{#if active}
				<UiTimer start={active.start} size={30} />
				<span class="muted">с {fmtT(active.start)}</span>
			{:else if lastWake}
				<UiTimer start={lastWake.end} size={26} muted />
				<span class="muted">проснулся в {fmtT(lastWake.end)}</span>
			{:else}
				<span class="muted">нажмите «Уложить», чтобы начать</span>
			{/if}
		</div>
		<UiButton variant={active ? 'primary' : 'ghost'} icon={active ? 'sun' : 'moon'} small onclick={toggle}>
			{active ? 'Проснулся' : 'Уложить'}
		</UiButton>
	</div>
</UiCard>

<style>
	.sleep-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--sp-6);
	}
	.sleep-state {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}
	.state-label {
		font-size: var(--fs-sm);
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.6px;
		color: var(--dim);
	}
	.state-label.asleep {
		color: var(--lav);
	}
</style>
