<script>
	import { fmtClock } from '$lib/js/Format/index.js';
	import clockState from '$lib/svelte/state/ClockState/index.js';

	/** Таймер, считающий от абсолютной метки старта — не сбивается при сворачивании браузера. */
	let { start = null, size = 34, muted = false } = $props();

	const elapsed = $derived(start ? Math.max(0, clockState.now - new Date(start).getTime()) : 0);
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
