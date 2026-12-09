<script>
	/**
	 * UiField — поле формы с подписью.
	 * Лейбл слева, контрол справа.
	 */
	let {
		label = '',
		type = 'text',
		value = $bindable(''),
		placeholder = '',
		hint = '',
		maxlength = undefined,
		max = undefined,
		min = undefined,
		inputmode = undefined,
		autocomplete = undefined,
		disabled = false,
		oninput = null
	} = $props();
</script>

<label class="field">
	{#if label}<span class="lbl">{label}</span>{/if}
	<div class="control-wrap">
		<input
			class="input"
			{type}
			{placeholder}
			{maxlength}
			{max}
			{min}
			{inputmode}
			{autocomplete}
			{disabled}
			bind:value
			oninput={(e) => oninput?.(e.currentTarget.value)}
		/>
		{#if hint}<span class="hint">{hint}</span>{/if}
	</div>
</label>

<style>
	.field {
		display: grid;
		grid-template-columns: 140px 1fr;
		align-items: center;
		gap: var(--sp-4);
		margin-bottom: var(--sp-3);
	}
	.lbl {
		font-size: var(--fs-sm);
		color: var(--text);
		font-weight: 600;
	}
	.control-wrap {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.input {
		padding: 3px 8px;
		font-size: var(--fs-sm);
		height: 30px;
	}
	.hint {
		font-size: var(--fs-xs);
		color: var(--dim);
	}
</style>
