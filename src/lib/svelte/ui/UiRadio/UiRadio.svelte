<script>
	/**
	 * UiRadio — группа радиокнопок для выбора одного варианта из нескольких.
	 *
	 * Стоит в настройках модуля там, где раньше был выпадающий список: варианты видны сразу,
	 * лишнего тапа нет. Свитчер (`UiSwitch`) остался один на весь раздел — включение модуля
	 * в строке списка, поэтому выбор значения рисуется именно радиокнопками.
	 *
	 * Нативные input'ы, а не div'ы с role: стрелки, пробел и озвучка работают из коробки.
	 * Источник правды — родитель: своего состояния у компонента нет, клик отдаёт значение
	 * наверх через `onChange`.
	 */
	let { label = '', hint = '', options = [], value = null, name = '', onChange = null } = $props();

	/* Одна группа — одно имя: две группы с одинаковым name склеились бы в одну */
	const group = $derived(name || `radio-${Math.random().toString(36).slice(2, 8)}`);
</script>

<div class="radio-field">
	{#if label}<span class="lbl">{label}</span>{/if}
	<div class="opts" role="radiogroup" aria-label={label || undefined}>
		{#each options as opt (opt.value)}
			<label class="opt" class:on={value === opt.value}>
				<input
					type="radio"
					name={group}
					value={opt.value}
					checked={value === opt.value}
					onchange={() => onChange?.(opt.value)}
				/>
				<span class="txt">{opt.label}</span>
			</label>
		{/each}
	</div>
	{#if hint}<span class="hint">{hint}</span>{/if}
</div>

<style>
	.radio-field {
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
		margin-bottom: var(--sp-3);
	}
	.lbl {
		font-size: var(--fs-sm);
		color: var(--text);
		font-weight: 600;
	}
	.opts {
		display: flex;
		flex-direction: column;
	}
	/* Строка целиком — цель для пальца: сам кружок 18px, а тапать можно по всей ширине */
	.opt {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		min-height: 40px;
		padding: 0 var(--sp-3);
		border-radius: var(--r-sm);
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
	}
	.opt:active {
		background: var(--tile);
	}
	input {
		width: 18px;
		height: 18px;
		margin: 0;
		flex-shrink: 0;
		accent-color: var(--accent);
		cursor: pointer;
	}
	.txt {
		font-size: var(--fs-sm);
		color: var(--text);
	}
	.on .txt {
		font-weight: 600;
	}
	.hint {
		font-size: var(--fs-xs);
		color: var(--dim);
		padding: 0 var(--sp-3);
	}
</style>
