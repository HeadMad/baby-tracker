<script>
	/**
	 * ModuleSettingsForm — форма настроек модуля.
	 *
	 * Одна на два места: спойлер в списке настроек и модалку с карточки. Поля строятся
	 * из settings-схемы типа модуля, поэтому новый модуль с настройками не требует
	 * правок ни здесь, ни в разметке.
	 *
	 * Типы полей: text, number, select, toggle и icons — сетка SVG-иконок, из которой
	 * универсальный модуль выбирает свою. Никаких эмодзи: иконка — это имя из реестра.
	 */
	import UiField from '$lib/svelte/ui/UiField/index.js';
	import UiSelect from '$lib/svelte/ui/UiSelect/index.js';
	import UiSwitch from '$lib/svelte/ui/UiSwitch/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import { trackerState } from '$lib/svelte/state/index.js';
	import { MODULE_TYPES } from '$lib/js/Modules/index.js';

	let { instance } = $props();

	const meta = $derived(MODULE_TYPES[instance.type]);
	const fields = $derived(meta?.settings || []);

	function patch(key, value) {
		trackerState.setModuleSettings(instance.id, { [key]: value });
	}
</script>

{#if !fields.length}
	<p class="muted empty">У этого модуля нет настроек.</p>
{:else}
	{#each fields as field (field.key)}
		{@const current = instance.settings?.[field.key] ?? field.default}
		{#if field.type === 'text'}
			<UiField
				label={field.label}
				value={String(current ?? '')}
				hint={field.hint || ''}
				oninput={(v) => patch(field.key, v)}
			/>
		{:else if field.type === 'number'}
			<UiField
				label={field.label}
				type="number"
				value={String(current ?? '')}
				min={field.min}
				max={field.max}
				hint={field.hint || ''}
				oninput={(v) => patch(field.key, Number(v))}
			/>
		{:else if field.type === 'select'}
			<UiSelect
				label={field.label}
				value={String(current ?? '')}
				options={field.options}
				hint={field.hint || ''}
				onchange={(v) => patch(field.key, v)}
			/>
		{:else if field.type === 'icons'}
			<div class="icons-field">
				<span class="lbl">{field.label}</span>
				<div class="grid" role="radiogroup" aria-label={field.label}>
					{#each field.options as opt (opt.value)}
						<button
							type="button"
							class="ic"
							class:on={current === opt.value}
							onclick={() => patch(field.key, opt.value)}
							title={opt.label}
							aria-label={opt.label}
							role="radio"
							aria-checked={current === opt.value}
						>
							<UiIcon name={opt.value} size={18} />
						</button>
					{/each}
				</div>
				{#if field.hint}<span class="hint">{field.hint}</span>{/if}
			</div>
		{:else if field.type === 'toggle'}
			<UiSwitch
				checked={!!current}
				label={field.label}
				hint={field.hint || ''}
				onChange={(v) => patch(field.key, v)}
			/>
		{/if}
	{/each}
{/if}

<style>
	.empty {
		padding: var(--sp-3) 0;
	}
	.icons-field {
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
	}
	.lbl {
		font-size: var(--fs-sm);
		font-weight: 600;
		color: var(--dim);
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
		background: var(--card2);
		color: var(--dim);
		cursor: pointer;
		padding: 0;
	}
	.ic.on {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent);
	}
	.hint {
		font-size: var(--fs-xs);
		color: var(--dim);
	}
</style>
