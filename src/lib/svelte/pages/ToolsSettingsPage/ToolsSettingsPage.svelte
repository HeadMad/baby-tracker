<script>
	/**
	 * ToolsSettingsPage — инструменты шапки: белый шум и колокольчик.
	 *
	 * Строки здесь — кнопки в шапке справа от действия страницы. Порядок строк (сверху вниз)
	 * задаёт порядок кнопок слева направо. Шапка одна на все экраны, поэтому порядок тоже один.
	 *
	 * Конструктор блока живёт в `ToolList` — он устроен как `ModuleList`: свитчеры, меню блока
	 * с сортировкой, перетаскивание за ручку.
	 */
	import { goto } from '$app/navigation';
	import { base } from '$app/paths';
	import AppHeader from '$lib/svelte/features/AppHeader/index.js';
	import ToolList from '$lib/svelte/features/ToolList/index.js';
	import { trackerState } from '$lib/svelte/state/index.js';
	import { plural } from '$lib/js/Format/index.js';

	/* Счётчик переехал из шапки блока в подзаголовок страницы: «2 кнопки в шапке» */
	const onCount = $derived(trackerState.toolsOn.length);
	const subtitle = $derived(`${onCount} ${plural(onCount, 'кнопка', 'кнопки', 'кнопок')} в шапке`);

	/** Назад — в меню настроек; шапка одна на все страницы, стрелка та же */
	function back() {
		goto(`${base}/settings/`);
	}
</script>

<AppHeader title="Инструменты" {subtitle} {back} />

<div class="page-enter">
	<ToolList />

	<p class="hint">
		Сверху вниз — слева направо: так кнопки и встанут рядом с действием страницы. Порядок общий для всех
		экранов: шапка одна. Свитчер убирает инструмент из шапки целиком — настройки при этом не теряются,
		достаточно включить обратно.
	</p>
</div>

<style>
	/* Тот же ритм, что у страницы модулей: блок, затем 20px и подсказка */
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
