<script>
	/**
	 * UiToggle — кастомный свитчер с текстовыми метками по бокам и движком с иконкой.
	 */
	import UiIcon from '../UiIcon/index.js';

	let {
		value = $bindable('milk'),
		leftValue = 'milk',
		rightValue = 'formula',
		leftLabel = 'Грудное молоко',
		rightLabel = 'Смесь',
		leftIcon = 'breast',
		rightIcon = 'bottle',
		ariaLabel = 'Переключатель'
	} = $props();

	const isRight = $derived(value === rightValue);

	function toggle() {
		value = isRight ? leftValue : rightValue;
	}
</script>

<button
	type="button"
	class="toggle"
	class:is-right={isRight}
	onclick={toggle}
	role="switch"
	aria-checked={isRight}
	aria-label={ariaLabel}
>
	<span class="lbl left" class:active={!isRight}>{leftLabel}</span>
	<span class="track">
		<span class="thumb">
			<UiIcon name={isRight ? rightIcon : leftIcon} size={15} />
		</span>
	</span>
	<span class="lbl right" class:active={isRight}>{rightLabel}</span>
</button>

<style>
	.toggle {
		display: inline-flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--sp-4);
		background: var(--card2);
		border: 1px solid var(--border);
		border-radius: 999px;
		padding: 6px var(--sp-5);
		width: 100%;
		cursor: pointer;
		user-select: none;
		transition: border-color var(--dur-fast) ease;
	}
	.toggle:hover {
		border-color: var(--accent-strong);
	}
	.lbl {
		font-size: var(--fs-sm);
		font-weight: 600;
		color: var(--dim);
		transition: color var(--dur-fast) ease;
		text-align: left;
	}
	.lbl.right {
		text-align: right;
	}
	.lbl.active {
		color: var(--text);
	}
	.track {
		position: relative;
		width: 48px;
		height: 28px;
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: 999px;
		flex-shrink: 0;
		transition: background var(--dur-fast) ease;
	}
	.thumb {
		position: absolute;
		top: 2px;
		left: 2px;
		width: 22px;
		height: 22px;
		background: var(--accent-strong);
		color: var(--on-accent);
		border-radius: 50%;
		display: grid;
		place-items: center;
		transition: transform 0.2s var(--ease);
		box-shadow: 0 2px 6px rgb(0 0 0 / 0.2);
	}
	.toggle.is-right .thumb {
		transform: translateX(20px);
		background: var(--mint);
		color: var(--bg);
	}
</style>
