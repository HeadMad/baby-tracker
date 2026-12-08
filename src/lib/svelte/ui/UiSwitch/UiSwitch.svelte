<script>
	let { checked = $bindable(false), label = '', hint = '', disabled = false, onChange = null } = $props();

	/** Переключение с уведомлением родителя: checked остаётся $bindable, onChange — опциональный хук. */
	function toggle() {
		if (disabled) return;
		checked = !checked;
		onChange?.(checked);
	}
</script>

<label class="switch-row" class:disabled>
	<div class="switch-txt">
		<span class="switch-label">{label}</span>
		{#if hint}<span class="switch-hint">{hint}</span>{/if}
	</div>
	<button
		class="switch"
		class:on={checked}
		role="switch"
		aria-checked={checked}
		aria-label={label}
		{disabled}
		onclick={toggle}
	>
		<span class="knob"></span>
	</button>
</label>

<style>
	.switch-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--sp-6);
		min-height: var(--tap);
		padding: var(--sp-2) 0;
		cursor: pointer;
		border-top: 1px solid transparent;
	}
	.switch-row + :global(.switch-row) {
		border-top-color: var(--border);
	}
	.disabled {
		opacity: 0.5;
	}
	.switch-txt {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}
	.switch-label {
		font-size: var(--fs-md);
		font-weight: 600;
	}
	.switch-hint {
		font-size: var(--fs-sm);
		color: var(--dim);
	}
	.switch {
		position: relative;
		width: 50px;
		height: 30px;
		border-radius: var(--r-pill);
		background: var(--card2);
		border: 1px solid var(--border);
		flex-shrink: 0;
		transition: background var(--dur-base) ease;
	}
	.switch.on {
		background: var(--accent-strong);
		border-color: var(--accent-strong);
	}
	.knob {
		position: absolute;
		top: 3px;
		left: 3px;
		width: 22px;
		height: 22px;
		border-radius: 50%;
		background: #fff;
		transition: transform var(--dur-base) var(--ease);
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
	}
	.switch.on .knob {
		transform: translateX(20px);
	}
</style>
