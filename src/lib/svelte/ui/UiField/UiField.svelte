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
		rows = 0,
		optional = false,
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
	{#if label}
		<span class="lbl">
			{label}
			<!-- Пометка живёт рядом с подписью, а не в подсказке: родитель видит её, не читая ничего -->
			{#if optional}<span class="optional">необязательно</span>{/if}
		</span>
	{/if}
	<div class="control-wrap">
		<!-- Строки больше нуля — это многострочное поле: текст помощи под «?» бывает длиннее строки,
		     и в однострочном поле его пришлось бы листать по горизонтали -->
		{#if rows > 0}
			<textarea
				class="input area"
				{placeholder}
				{maxlength}
				{disabled}
				{rows}
				bind:value
				oninput={(e) => oninput?.(e.currentTarget.value)}
			></textarea>
		{:else}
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
		{/if}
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
		display: flex;
		flex-direction: column;
		font-size: var(--fs-sm);
		color: var(--text);
		font-weight: 600;
	}
	/* Мелкий серый хвост под подписью — размер тот же, что у .hint */
	.optional {
		font-size: var(--fs-xs);
		font-weight: 400;
		color: var(--dim);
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
	/* Многострочное поле: высоту задают строки, тянуть его по вертикали родитель тоже может */
	.area {
		height: auto;
		min-height: 30px;
		padding: 6px 8px;
		line-height: var(--lh-relaxed);
		resize: vertical;
	}
	.hint {
		font-size: var(--fs-xs);
		color: var(--dim);
	}
</style>
