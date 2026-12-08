<script>
	/**
	 * ChildrenPage — экран «Дети».
	 *
	 * Состав и порядок карточек задаются раскладкой из настроек: страница ничего
	 * не знает про конкретные модули, она идёт по списку и просит ModuleRenderer.
	 *
	 * Шапка общая с экраном родителей (AppHeader): отличается только профиль слева.
	 * Шум и уведомления живут в ней же, поэтому отдельных шторок на странице нет.
	 */
	import AppHeader from '$lib/svelte/features/AppHeader/index.js';
	import ModuleRenderer from '$lib/svelte/features/ModuleRenderer/index.js';
	import { trackerState } from '$lib/svelte/state/index.js';

	const modules = $derived(trackerState.pageModules('child'));
</script>

<AppHeader scope="child" />

<div class="page-enter">
	{#each modules as instance (instance.id)}
		<ModuleRenderer {instance} />
	{/each}

	{#if !modules.length}
		<div class="empty">
			<p class="muted">Все модули выключены. Включите нужные в настройках — экран соберётся сам.</p>
		</div>
	{/if}
</div>

<style>
	.empty {
		padding: var(--sp-10) var(--sp-6);
		text-align: center;
		line-height: 1.5;
	}
</style>
