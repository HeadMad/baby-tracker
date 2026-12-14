<script>
	import UiIcon from '../UiIcon/index.js';

	let {
		icon = '',
		label = '',
		tone = 'default',
		active = false,
		full = false,
		onclick = () => {}
	} = $props();
</script>

<button class="chip tone-{tone}" class:active class:full {onclick}>
	{#if icon}<UiIcon name={icon} size={18} />{/if}
	<span>{label}</span>
</button>

<style>
	.chip {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--sp-3);
		min-height: var(--tap);
		padding: 0 var(--btn-px-lg);
		border-radius: var(--r-md);
		background: var(--card2);
		border: 1px solid var(--border);
		font-size: var(--fs-md);
		font-weight: 600;
		color: var(--text);
		line-height: 1.15;
	}
	/* Растянутый чип (grid 1fr, ряд из трёх): ширину даёт сетка, текст по центру —
	   большой боковой отступ только съедал бы место под подпись */
	.full {
		width: 100%;
		padding: 0 var(--sp-2);
	}
	.chip.active {
		border-color: var(--accent-strong);
		background: var(--accent-soft);
		color: var(--accent);
	}
	.tone-info {
		color: var(--info);
		border-color: color-mix(in srgb, var(--info) 40%, var(--border));
		background: var(--info-soft);
	}
	.tone-lav {
		color: var(--lav);
		border-color: color-mix(in srgb, var(--lav) 40%, var(--border));
		background: var(--lav-soft);
	}
	.tone-mint {
		color: var(--mint);
		border-color: color-mix(in srgb, var(--mint) 40%, var(--border));
		background: var(--mint-soft);
	}
	.tone-danger {
		color: var(--danger);
		border-color: color-mix(in srgb, var(--danger) 40%, var(--border));
		background: var(--danger-soft);
	}
	.chip.active.tone-info,
	.chip.active.tone-lav,
	.chip.active.tone-mint,
	.chip.active.tone-danger {
		filter: brightness(1.12);
		border-width: 2px;
	}
	span {
		overflow-wrap: anywhere;
	}
</style>
