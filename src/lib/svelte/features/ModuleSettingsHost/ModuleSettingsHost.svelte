<script>
	/**
	 * ModuleSettingsHost — модалка настроек модуля.
	 *
	 * Один хост на приложение: любая карточка вызывает uiState.openModuleSettings(id),
	 * и здесь открывается та же форма, что и в аккордеоне настроек. Дубля формы нет.
	 */
	import UiModal from '$lib/svelte/ui/UiModal/index.js';
	import ModuleSettingsForm from '../ModuleSettingsForm/index.js';
	import { trackerState, uiState } from '$lib/svelte/state/index.js';
	import { labelOf } from '$lib/js/Modules/index.js';

	const instance = $derived(
		uiState.moduleSettingsId ? trackerState.findModule(uiState.moduleSettingsId) : null
	);
	const title = $derived(instance ? labelOf(instance) : 'Модуль');
</script>

{#if instance}
	<UiModal
		open={true}
		{title}
		description="Те же настройки, что в разделе настроек"
		onclose={() => uiState.closeModuleSettings()}
	>
		<ModuleSettingsForm {instance} />
	</UiModal>
{/if}
