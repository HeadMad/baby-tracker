<script>
	/**
	 * ModulesSettingsPage — конструктор модулей одного блока: дети или родители.
	 *
	 * Блоков два, и каждый открывается своей страницей из меню настроек — переключателя-табов
	 * здесь нет: выбор блока уже сделан там, где на него нажали, а лишний переключатель только
	 * дублировал меню и съедал верх экрана.
	 *
	 * Вся логика конструктора осталась в ModuleList: перетаскивание карточек, включение и
	 * выключение, настройки модуля в спойлере, панель с сортировкой и добавлением. Меняется
	 * только то, какой блок показан. Блок статистики модулями не настраивается — его здесь нет.
	 */
	import { goto } from '$app/navigation';
	import { base } from '$app/paths';
	import AppHeader from '$lib/svelte/features/AppHeader/index.js';
	import ModuleList from '$lib/svelte/features/ModuleList/index.js';
	import { BLOCKS } from '$lib/js/Modules/index.js';
	import { trackerState } from '$lib/svelte/state/index.js';
	import { plural } from '$lib/js/Format/index.js';

	/** Блок открыт страницей: `/settings/children/` → `child`, `/settings/parents/` → `parent` */
	let { block = 'child' } = $props();

	const meta = $derived(BLOCKS[block] ?? BLOCKS.child);
	/* Сколько карточек в блоке. Раньше это был счётчик в шапке блока, но шапка ушла вслед за
	   плашкой — место счётчика теперь в подзаголовке страницы, где он ничего не двигает */
	const total = $derived(trackerState.allModules(block).length);
	const subtitle = $derived(`${meta.label} · ${total} ${plural(total, 'модуль', 'модуля', 'модулей')}`);

	/** Назад — в меню настроек */
	function back() {
		goto(`${base}/settings/`);
	}
</script>

<AppHeader title="Модули" {subtitle} {back} />

<div class="page-enter">
	<ModuleList {block} />

	<p class="hint">
		Сверху вниз — порядок карточек на странице «{meta.label}». Свитчер включает и выключает модуль, ручка
		перетаскивает; «Сортировать» показывает ручки, «Добавить» заводит новый модуль и сразу открывает его
		настройки.
	</p>
</div>

<style>
	/* Список и подсказка — разные вещи: 20px просвета вместо прежних 4px, которые получались
	   из отрицательного поля подсказки */
	.page-enter {
		display: flex;
		flex-direction: column;
		gap: var(--sp-10);
		padding-bottom: var(--sp-16);
	}
	.hint {
		font-size: var(--fs-sm);
		line-height: var(--lh-relaxed);
		color: var(--dim);
		margin: 0;
	}
</style>
