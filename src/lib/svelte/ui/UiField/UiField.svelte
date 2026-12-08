<script>
	/**
	 * UiField — поле формы с подписью.
	 * Один компонент на все текстовые вводы: имя ребёнка, дата рождения, почта, код.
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
</label>

<style>
	.field {
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
		margin-bottom: var(--sp-6);
	}
	.lbl {
		font-size: var(--fs-sm);
		color: var(--dim);
		font-weight: 600;
	}
</style>
