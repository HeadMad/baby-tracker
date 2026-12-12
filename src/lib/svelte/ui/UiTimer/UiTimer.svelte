<script>
	import { fmtClock } from '$lib/js/Format/index.js';
	import clockState from '$lib/svelte/state/ClockState/index.js';

	/* Время считаем от метки старта, а не копим счётчик: цифра всегда равна «сейчас − начало».
	   skipMs вычитает то, что в кормлении не считается: паузы короче пяти минут, после которых
	   таймер продолжает ту же запись, а не начинает новую */
	let { start = null, size = 34, muted = false, skipMs = 0 } = $props();

	const elapsed = $derived(
		start ? Math.max(0, clockState.now - new Date(start).getTime() - (skipMs || 0)) : 0
	);
</script>

<span class="timer" class:muted style="font-size: {size}px">{fmtClock(elapsed)}</span>

<style>
	.timer {
		font-weight: 700;
		letter-spacing: 0.5px;
		color: var(--text);
		line-height: 1.1;
	}
	.muted {
		color: var(--dim);
		font-weight: 600;
	}
</style>
