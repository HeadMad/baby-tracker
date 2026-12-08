<script>
	/**
	 * ModuleRenderer — сопоставление типа модуля и компонента карточки.
	 *
	 * Единственное место, где живёт таблица «тип → компонент». Страницы не знают
	 * про конкретные карточки: они идут по раскладке из настроек и просят
	 * отрисовать модуль. Добавили тип — дописали строку здесь.
	 */
	import SleepCard from '../SleepCard/index.js';
	import FeedCard from '../FeedCard/index.js';
	import DiaperCard from '../DiaperCard/index.js';
	import BathCard from '../BathCard/index.js';
	import MedsCard from '../MedsCard/index.js';
	import SymptomsCard from '../SymptomsCard/index.js';
	import MealsCard from '../MealsCard/index.js';
	import WaterCard from '../WaterCard/index.js';
	import NotesCard from '../NotesCard/index.js';
	import RemindersCard from '../RemindersCard/index.js';
	import GenericCard from '../GenericCard/index.js';
	import { hasSettings } from '$lib/js/Modules/index.js';
	import { uiState } from '$lib/svelte/state/index.js';

	let { instance } = $props();

	const settings = $derived(instance.settings || {});
	/* undefined, а не '': пусть карточка возьмёт свой заголовок по умолчанию */
	const title = $derived(settings.title || undefined);
	const configurable = $derived(hasSettings(instance));

	const openSettings = () => uiState.openModuleSettings(instance.id);
	const onSettings = $derived(configurable ? openSettings : null);
</script>

{#if instance.type === 'sleep'}
	<SleepCard {title} {onSettings} />
{:else if instance.type === 'feed'}
	<FeedCard {title} {onSettings} />
{:else if instance.type === 'diaper'}
	<DiaperCard {title} {onSettings} />
{:else if instance.type === 'bath'}
	<BathCard {title} {onSettings} />
{:else if instance.type === 'meds'}
	<MedsCard owner={settings.owner || 'child'} {title} {onSettings} />
{:else if instance.type === 'symptoms'}
	<SymptomsCard {title} {onSettings} />
{:else if instance.type === 'meals'}
	<MealsCard {title} {onSettings} />
{:else if instance.type === 'water'}
	<WaterCard {title} {onSettings} />
{:else if instance.type === 'notes'}
	<NotesCard {title} {onSettings} />
{:else if instance.type === 'reminders'}
	<RemindersCard {instance} {title} {onSettings} />
{:else}
	<GenericCard {instance} {onSettings} />
{/if}
