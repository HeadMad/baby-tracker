<script>
	/**
	 * ModuleSettingsForm — настройки существующего модуля.
	 *
	 * Одна на два места: спойлер в списке настроек и модалку с карточки. Сам ничего не рисует:
	 * схема полей общая с конструктором (`ModuleFields`), здесь только запись в хранилище.
	 *
	 * Выключение модуля — свитчер в строке списка, а не здесь: в спойлере живут конкретные
	 * значения, и «да/нет» рисуются чекбоксами, выбор из вариантов — радиокнопками.
	 */
	import ModuleFields from '../ModuleFields/index.js';
	import { trackerState } from '$lib/svelte/state/index.js';
	import { MODULE_TYPES } from '$lib/js/Modules/index.js';

	let { instance } = $props();

	const meta = $derived(MODULE_TYPES[instance.type]);
	const fields = $derived(meta?.settings || []);
	const values = $derived(instance.settings || {});

	function patch(key, value) {
		trackerState.setModuleSettings(instance.id, { [key]: value });
	}
</script>

<ModuleFields {fields} {values} onchange={patch} />
