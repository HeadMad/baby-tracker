<script>
	/**
	 * UiCheck — чекбокс для списков и массовых действий.
	 *
	 * Нативный input со своим размером и accent-color: браузер сам рисует галочку
	 * и сам умеет третье состояние. `indeterminate` — свойство DOM, атрибута для него
	 * нет, поэтому ставим его в эффекте, а не в разметке. Подпись уходит в aria-label:
	 * визуально рядом с чекбоксом стоит текст, который описывает всю строку.
	 *
	 * Компонент управляемый: своего состояния у него нет, источник правды — родитель.
	 * Поэтому после клика input возвращается к тому значению, которое решил родитель:
	 * так чекбокс не может «залипнуть» в состоянии, расходящемся с набором выделенных.
	 * Колбэк называется onChange (как у UiSwitch); onchange опечаткой не сработает.
	 */
	let { checked = false, indeterminate = false, disabled = false, label = '', onChange = null } =
		$props();

	let el = $state(null);

	function sync() {
		if (!el) return;
		el.checked = checked;
		el.indeterminate = indeterminate;
	}

	$effect(() => {
		void checked;
		void indeterminate;
		sync();
	});

	function change(e) {
		onChange?.(e.currentTarget.checked);
		/* Родитель мог решить оставить состояние прежним — тогда input уже переключён
		   браузером, и его нужно вернуть к правде родителя */
		queueMicrotask(sync);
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
