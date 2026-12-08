<script>
	/**
	 * HeaderModuleHost — один хост на приложение: открывает модуль из шапки.
	 *
	 * Меню из трёх точек только сообщает id (uiState.openHeaderModule), а здесь
	 * решается, чем его показать: у модуля есть view — открываем соответствующую
	 * шторку; у модуля без view — шторку с его настройками.
	 *
	 * Лежит в widgets, а не в features, потому что собирает features (форму настроек)
	 * и widgets (шторку шума) — слой ниже этого не имеет права так делать.
	 */
	import UiSheet from '$lib/svelte/ui/UiSheet/index.js';
	import NoiseSheet from '../NoiseSheet/index.js';
	import ModuleSettingsForm from '$lib/svelte/features/ModuleSettingsForm/index.js';
	import { trackerState, uiState } from '$lib/svelte/state/index.js';
	import { labelOf, viewOf } from '$lib/js/Modules/index.js';

	const instance = $derived(
		uiState.headerModuleId ? trackerState.findModule(uiState.headerModuleId) : null
	);
	const view = $derived(instance ? viewOf(instance) : null);
	const title = $derived(instance ? labelOf(instance) : '');
	const close = () => uiState.closeHeaderModule();
</script>

{#if instance}
	{#if view === 'noise'}
		<NoiseSheet open={true} onclose={close} />
	{:else}
		<UiSheet open={true} {title} description="Настройки модуля в шапке" {onclose}>
			<ModuleSettingsForm {instance} />
		</UiSheet>
	{/if}
{/if}
