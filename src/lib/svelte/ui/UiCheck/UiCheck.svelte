<script>
	/**
	 * UiCheck — чекбокс для списков и массовых действий.
	 *
	 * Нативный input со своим размером и accent-color: браузер сам рисует галочку
	 * и сам умеет третье состояние. `indeterminate` — свойство DOM, атрибута для него
	 * нет, поэтому ставим его в эффекте, а не в разметке. Подпись уходит в aria-label:
	 * визуально рядом с чекбоксом стоит текст, который описывает всю строку.
	 */
	let {
		checked = $bindable(false),
		indeterminate = false,
		disabled = false,
		label = '',
		onChange = null
	} = $props();

	let el = $state(null);

	$effect(() => {
		if (el) el.indeterminate = indeterminate;
	});

	function change(e) {
		checked = e.currentTarget.checked;
		onChange?.(checked);
	}
</script>

<label class="check" class:disabled title={label || undefined}>
	<input
		type="checkbox"
		bind:this={el}
		{checked}
		{disabled}
		onchange={change}
		aria-label={label || undefined}
	/>
</label>

<style>
	.check {
		display: grid;
		place-items: center;
		flex-shrink: 0;
		cursor: pointer;
	}
	input {
		width: 18px;
		height: 18px;
		margin: 0;
		accent-color: var(--accent);
		cursor: pointer;
	}
	.disabled {
		opacity: 0.5;
		cursor: default;
	}
	.disabled input {
		cursor: default;
	}
</style>
