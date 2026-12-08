<script>
	/**
	 * ParentsPage — экран «Родители».
	 *
	 * Экран любого взрослого: папы, бабушки, няни — кто именно, определяет активный
	 * профиль в шапке. Шапка та же, что у детей: те же уведомления и то же меню общих
	 * модулей. Состав карточек приходит из раскладки блока parent.
	 *
	 * Пустое состояние повторяет детский экран: иконка, объяснение и кнопка в
	 * настройки, чтобы выключенные модули не выглядели поломкой.
	 */
	import { base } from '$app/paths';
	import AppHeader from '$lib/svelte/features/AppHeader/index.js';
	import ModuleRenderer from '$lib/svelte/features/ModuleRenderer/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import { trackerState } from '$lib/svelte/state/index.js';

	const modules = $derived(trackerState.pageModules('parent'));
</script>

<AppHeader scope="parent" />

<div class="page-enter">
	{#each modules as instance (instance.id)}
		<ModuleRenderer {instance} />
	{/each}

	{#if !modules.length}
		<div class="empty">
			<UiIcon name="settings" size={28} />
			<p class="muted">
				Модули выключены. Включите нужные в настройках — экран соберётся сам.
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
