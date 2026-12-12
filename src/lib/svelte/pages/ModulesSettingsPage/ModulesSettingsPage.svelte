<script>
	/**
	 * ModulesSettingsPage — конструктор модулей одного блока: дети или родители.
	 *
	 * Страница одна, блоков два — поэтому сверху табы, а ниже `ModuleList` выбранного блока.
	 * Вся логика конструктора осталась в ModuleList: перетаскивание карточек, включение и
	 * выключение, настройки модуля в спойлере, сортировка из меню блока. Меняется только то,
	 * какой блок показан.
	 *
	 * Табы — ссылки, а не локальное состояние: так адрес всегда честно говорит, что открыто,
	 * а «назад» и перезагрузка возвращают туда же. Блок статистики модулями не настраивается —
	 * его здесь нет.
	 */
	import { goto } from '$app/navigation';
	import { base } from '$app/paths';
	import AppHeader from '$lib/svelte/features/AppHeader/index.js';
	import ModuleList from '$lib/svelte/features/ModuleList/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';

	let { tab = 'child' } = $props();

	const TABS = [
		{ value: 'child', label: 'Дети', icon: 'baby', href: `${base}/settings/children/` },
		{ value: 'parent', label: 'Родители', icon: 'mom', href: `${base}/settings/parents/` }
	];

	const current = $derived(TABS.find((t) => t.value === tab) ?? TABS[0]);

	/** Назад — в меню настроек */
	function back() {
		goto(`${base}/settings/`);
	}
</script>

<AppHeader title="Модули" subtitle="Порядок карточек" {back} />

<div class="page-enter">
	<div class="seg" role="tablist" aria-label="Блок настроек">
		{#each TABS as t (t.value)}
			<a
				role="tab"
				href={t.href}
				class:active={t.value === current.value}
				aria-selected={t.value === current.value}
			>
				<UiIcon name={t.icon} size={16} />
				{t.label}
			</a>
		{/each}
	</div>

	<ModuleList block={current.value} />

	<p class="hint">
		Сверху вниз — порядок карточек на странице «{current.label}». Свитчер включает и выключает модуль, ручка
		перетаскивает, меню блока добавляет новые модули и включает сортировку.
	</p>
</div>

<style>
	.page-enter {
		display: flex;
		flex-direction: column;
		gap: var(--sp-6);
		padding-bottom: var(--sp-12);
	}
	.hint {
		font-size: var(--fs-sm);
		line-height: var(--lh-relaxed);
		color: var(--dim);
		margin: calc(var(--sp-4) * -1) 0 0;
	}
</style>
