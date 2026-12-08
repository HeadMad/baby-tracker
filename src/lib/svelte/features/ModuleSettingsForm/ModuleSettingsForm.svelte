<script>
	/**
	 * ModuleSettingsForm — форма настроек модуля.
	 *
	 * Одна на два места: аккордеон в настройках и модалка с карточки.
	 * Поля строятся из settings-схемы типа модуля, поэтому новый модуль
	 * с настройками не требует правок ни здесь, ни в интерфейсе.
	 */
	import UiField from '$lib/svelte/ui/UiField/index.js';
	import UiSelect from '$lib/svelte/ui/UiSelect/index.js';
	import UiSwitch from '$lib/svelte/ui/UiSwitch/index.js';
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
	<p class="muted">У этого модуля нет настроек.</p>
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
