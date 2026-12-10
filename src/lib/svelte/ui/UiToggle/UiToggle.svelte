<script>
	/**
	 * UiToggle — кастомный свитчер: подписи по бокам крупным текстом,
	 * по центру дорожка с бегунком, иконка на бегунке меняется по положению.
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
			<UiIcon name={isRight ? rightIcon : leftIcon} size={16} />
		</span>
	</span>

	<span class="lbl right" class:active={isRight}>{rightLabel}</span>
</button>

<style>
	.toggle {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: var(--sp-3);
		width: 100%;
		padding: var(--sp-2) 0;
		background: transparent;
		border: none;
		cursor: pointer;
		user-select: none;
		-webkit-tap-highlight-color: transparent;
	}

	.lbl {
		font-size: var(--fs-md);
		font-weight: 600;
		color: var(--dim);
		transition: color var(--dur-fast) ease;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.lbl.left {
		text-align: right;
	}
	.lbl.right {
		text-align: left;
	}
	.lbl.active {
		color: var(--text);
		font-weight: 700;
	}

	.track {
		position: relative;
		width: 56px;
		height: 32px;
		background: var(--card2);
		border: 1px solid var(--border);
		border-radius: 999px;
		flex-shrink: 0;
		transition:
			background var(--dur-fast) ease,
			border-color var(--dur-fast) ease;
	}
	.toggle.is-right .track {
		background: var(--accent-soft);
		border-color: var(--accent);
	}

	.thumb {
		position: absolute;
		top: 3px;
		left: 3px;
		width: 24px;
		height: 24px;
		background: var(--accent);
		color: var(--on-accent);
		border-radius: 50%;
		display: grid;
		place-items: center;
		transition: transform 0.22s var(--ease), background var(--dur-fast) ease;
	}
	.toggle.is-right .thumb {
		transform: translateX(26px);
	}

	/* Тонкое кольцо фокуса для клавиатуры */
	.toggle:focus-visible .track {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
</style>
