<script>
	/**
	 * ChildrenPage — экран «Дети».
	 *
	 * Состав и порядок карточек задаются раскладкой из настроек: страница ничего
	 * не знает про конкретные модули, она идёт по списку и просит ModuleRenderer.
	 *
	 * Шапка общая с экраном родителей (AppHeader): отличается только профиль слева.
	 * Шум и уведомления живут в ней же, поэтому отдельных шторок на странице нет.
	 *
	 * Пустое состояние ведёт в настройки: там свитчеры модулей, и без ссылки
	 * «Включить модули» новичок видел только тупик с текстом.
	 */
	import { base } from '$app/paths';
	import AppHeader from '$lib/svelte/features/AppHeader/index.js';
	import ModuleRenderer from '$lib/svelte/features/ModuleRenderer/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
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
			<UiIcon name="settings" size={28} />
			<p class="muted">
				Все модули выключены. Включите нужные в настройках — экран соберётся сам.
			</p>
			<a class="btn btn-soft" href={`${base}/settings/`}>Включить модули</a>
		</div>
	{/if}
</div>

<style>
	.empty {
		padding: var(--sp-10) var(--sp-6);
		text-align: center;
		line-height: 1.5;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--sp-5);
	}
	.empty :global(svg) {
		color: var(--dim);
	}
	.empty .muted {
		max-width: 34ch;
		margin: 0;
	}
</style>
