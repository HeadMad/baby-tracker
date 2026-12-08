<script>
	/**
	 * ParentsPage — экран «Родители».
	 *
	 * Экран любого взрослого: папы, бабушки, няни — кто именно, определяет активный
	 * профиль в шапке. Шапка та же, что у детей: те же уведомления и то же меню общих
	 * модулей. Состав карточек приходит из раскладки блока parent.
	 */
	import AppHeader from '$lib/svelte/features/AppHeader/index.js';
	import ModuleRenderer from '$lib/svelte/features/ModuleRenderer/index.js';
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
			<p class="muted">Модули выключены. Добавьте их в настройках.</p>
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
