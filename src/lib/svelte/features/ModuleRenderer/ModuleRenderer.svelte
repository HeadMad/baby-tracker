<script>
	/**
	 * ModuleRenderer — сопоставление типа модуля и компонента карточки.
	 *
	 * Единственное место, где живёт таблица «тип → компонент». Страницы не знают
	 * про конкретные карточки: они идут по раскладке из настроек и просят
	 * отрисовать модуль. Добавили тип — дописали строку здесь.
	 *
	 * Настроек у карточки нет: они открываются на экране настроек, а в шапке
	 * карточки — только стрелка, сворачивающая блок.
	 */
	import SleepCard from '../SleepCard/index.js';
	import FeedCard from '../FeedCard/index.js';
	import DiaperCard from '../DiaperCard/index.js';
	import BathCard from '../BathCard/index.js';
	import MedsCard from '../MedsCard/index.js';
	import SymptomsCard from '../SymptomsCard/index.js';
	import RestlessnessCard from '../RestlessnessCard/index.js';
	import MealsCard from '../MealsCard/index.js';
	import WaterCard from '../WaterCard/index.js';
	import NotesCard from '../NotesCard/index.js';
	/* reminder — старый конструктор из v7: рисуем ту же карточку, чтобы старые раскладки не остались пустыми */
	import RemindersCard from '../RemindersCard/index.js';
	import GenericCard from '../GenericCard/index.js';

	let { instance } = $props();

	const settings = $derived(instance.settings || {});
	/* undefined, а не '': пусть карточка возьмёт свой заголовок по умолчанию */
	const title = $derived(settings.title || undefined);
</script>

{#if instance.type === 'sleep'}
	<SleepCard {title} cardId={instance.id} />
{:else if instance.type === 'feed'}
	<FeedCard {title} cardId={instance.id} />
{:else if instance.type === 'diaper'}
	<DiaperCard {title} cardId={instance.id} />
{:else if instance.type === 'bath'}
	<BathCard {title} cardId={instance.id} />
{:else if instance.type === 'meds'}
	<MedsCard owner={settings.owner || 'child'} {title} cardId={instance.id} />
{:else if instance.type === 'symptoms'}
	<SymptomsCard {title} cardId={instance.id} />
{:else if instance.type === 'restlessness'}
	<RestlessnessCard {title} cardId={instance.id} />
{:else if instance.type === 'meals'}
	<MealsCard {title} cardId={instance.id} />
{:else if instance.type === 'water'}
	<WaterCard {title} cardId={instance.id} />
{:else if instance.type === 'notes'}
	<NotesCard {title} cardId={instance.id} />
{:else if instance.type === 'reminders' || instance.type === 'reminder'}
	<RemindersCard {instance} {title} icon={settings.icon} cardId={instance.id} />
{:else}
	<GenericCard {instance} {title} cardId={instance.id} />
{/if}
