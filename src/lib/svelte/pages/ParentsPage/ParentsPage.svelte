<script>
	/**
	 * ParentsPage — экран «Родители».
	 *
	 * Раньше это был экран «Мама». Теперь это экран любого взрослого: папы,
	 * бабушки, няни. Кто именно — определяет активный профиль в шапке.
	 * Состав карточек, как и у детей, приходит из раскладки модулей.
	 */
	import ParentHeader from '$lib/svelte/features/ParentHeader/index.js';
	import ModuleRenderer from '$lib/svelte/features/ModuleRenderer/index.js';
	import { trackerState } from '$lib/svelte/state/index.js';

	const modules = $derived(trackerState.pageModules('parent'));
</script>

<ParentHeader />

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
