<script>
	import UiIcon from '../UiIcon/index.js';

	let {
		value = $bindable(0),
		min = 0,
		max = 2000,
		step = 10,
		unit = 'мл',
		onChange = null
	} = $props();

	function bump(delta) {
		const next = Math.min(max, Math.max(min, value + delta));
		value = next;
		onChange?.(next);
	}
</script>

<div class="stepper">
	<button class="step-btn" onclick={() => bump(-step)} disabled={value <= min} aria-label="Уменьшить">
		<UiIcon name="minus" size={20} />
	</button>
	<div class="step-val mono">
		<span class="num">{value}</span>
		<span class="unit">{unit}</span>
	</div>
	<button class="step-btn" onclick={() => bump(step)} disabled={value >= max} aria-label="Увеличить">
		<UiIcon name="plus" size={20} />
	</button>
</div>

<style>
	.stepper {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--sp-5);
	}
	.step-btn {
		width: 56px;
		height: 56px;
		border-radius: var(--r-lg);
		background: var(--card2);
		border: 1px solid var(--border);
		display: grid;
		place-items: center;
		color: var(--text);
	}
	.step-btn:disabled {
		opacity: 0.4;
	}
	.step-val {
		display: flex;
		align-items: baseline;
		gap: var(--sp-3);
		flex: 1;
		justify-content: center;
	}
	.num {
		font-size: 34px;
		font-weight: 700;
		line-height: 1;
	}
	.unit {
		font-size: var(--fs-md);
		color: var(--dim);
		font-weight: 600;
	}
</style>
