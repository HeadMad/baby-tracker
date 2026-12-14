<script>
	/**
	 * ModuleFields — поля настроек по схеме типа модуля.
	 *
	 * Один рендер на два места: спойлер в списке модулей и конструктор нового модуля.
	 * Компонент ничего не знает о хранилище: значения приходят в `values`, правки уходят
	 * в `onchange(key, value)`. Кто именно сохраняет — решает родитель.
	 *
	 * Виды полей:
	 *   text / area / number — `UiField` (поле ввода, `rows > 0` — многострочное);
	 *   icons — сетка SVG-иконок из реестра, никаких эмодзи;
	 *   radio — `UiRadio`: варианты видны сразу, в отличие от выпадающего списка;
	 *   check — чекбокс: включение модуля свитчером живёт в строке списка, а внутри
	 *           настроек вариантов «да/нет» много, и свитчеры там читались бы как ещё
	 *           одно включение модуля.
	 *
	 * Поле без `optional: true` обязательно — конструктор не даст сохранить модуль.
	 */
	import UiField from '$lib/svelte/ui/UiField/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiRadio from '$lib/svelte/ui/UiRadio/index.js';

	let { fields = [], values = {}, onchange = null } = $props();

	const current = (field) => values?.[field.key] ?? field.default;

	/* Пометку «необязательно» рисует сам UiField, а не строка подписи: иначе она попадала бы
	   в жирный заголовок и читалась как часть названия поля */
</script>

{#if !fields.length}
	<p class="muted empty">У этого модуля нет настроек.</p>
{:else}
	{#each fields as field (field.key)}
		{@const value = current(field)}
		{#if field.type === 'text'}
			<UiField
				label={field.label}
				optional={!!field.optional}
				value={String(value ?? '')}
				placeholder={field.placeholder || ''}
				hint={field.hint || ''}
				maxlength={field.maxlength}
				oninput={(v) => onchange?.(field.key, v)}
			/>
		{:else if field.type === 'area'}
			<UiField
				label={field.label}
				optional={!!field.optional}
				value={String(value ?? '')}
				placeholder={field.placeholder || ''}
				hint={field.hint || ''}
				rows={field.rows || 3}
				maxlength={field.maxlength}
				oninput={(v) => onchange?.(field.key, v)}
			/>
		{:else if field.type === 'number'}
			<UiField
				label={field.label}
				type="number"
				value={String(value ?? '')}
				min={field.min}
				max={field.max}
				hint={field.hint || ''}
				oninput={(v) => onchange?.(field.key, Number(v))}
			/>
		{:else if field.type === 'radio'}
			<UiRadio
				label={field.label}
				value={value}
				options={field.options}
				hint={field.hint || ''}
				name={`field-${field.key}`}
				onChange={(v) => onchange?.(field.key, v)}
			/>
		{:else if field.type === 'check'}
			<label class="check-field">
				<input
					type="checkbox"
					class="box"
					checked={!!value}
					onchange={(e) => onchange?.(field.key, e.currentTarget.checked)}
				/>
				<span class="txt">
					<span class="lbl">{field.label}</span>
					{#if field.hint}<span class="hint">{field.hint}</span>{/if}
				</span>
			</label>
		{:else if field.type === 'icons'}
			<div class="icons-field">
				<span class="lbl">{field.label}</span>
				<div class="grid" role="radiogroup" aria-label={field.label}>
					{#each field.options as opt (opt.value)}
						<button
							type="button"
							class="ic"
							class:on={value === opt.value}
							onclick={() => onchange?.(field.key, opt.value)}
							title={opt.label}
							aria-label={opt.label}
							role="radio"
							aria-checked={value === opt.value}
						>
							<UiIcon name={opt.value} size={18} />
						</button>
					{/each}
				</div>
				{#if field.hint}<span class="hint">{field.hint}</span>{/if}
			</div>
		{/if}
	{/each}
{/if}

<style>
	.empty {
		padding: var(--sp-3) 0;
	}
	.lbl {
		font-size: var(--fs-sm);
		font-weight: 600;
		color: var(--dim);
	}
	.hint {
		font-size: var(--fs-xs);
		color: var(--dim);
	}
	/* Чекбокс — строка целиком: сам квадрат 18px, а тапать можно по подписи и подсказке */
	.check-field {
		display: flex;
		align-items: flex-start;
		gap: var(--sp-3);
		padding: var(--sp-2) 0;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
	}
	.box {
		width: 18px;
		height: 18px;
		margin: 1px 0 0;
		flex-shrink: 0;
		accent-color: var(--accent);
		cursor: pointer;
	}
	.txt {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.txt .lbl {
		color: var(--text);
	}
	.icons-field {
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
		margin-bottom: var(--sp-3);
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(40px, 1fr));
		gap: var(--sp-2);
	}
	.ic {
		aspect-ratio: 1;
		display: grid;
		place-items: center;
		border: 1px solid var(--border);
		border-radius: var(--r-sm);
		background: transparent;
		color: var(--dim);
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
	}
	.ic.on {
		color: var(--accent);
		border-color: var(--accent);
		background: var(--tile);
	}
</style>
