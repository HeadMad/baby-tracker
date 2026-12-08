<script>
	import { onMount } from 'svelte';
	import { base } from '$app/paths';
	import '$lib/css/index.css';
	import { trackerState, clockState, uiState } from '$lib/svelte/state/index.js';
	import { AppTabBar } from '$lib/svelte/features/index.js';
	import ChildEditModal from '$lib/svelte/features/ChildEditModal/index.js';
	import ParentEditModal from '$lib/svelte/features/ParentEditModal/index.js';
	import AuthModal from '$lib/svelte/features/AuthModal/index.js';
	import ModuleSettingsHost from '$lib/svelte/features/ModuleSettingsHost/index.js';
	import ToastHost from '$lib/svelte/widgets/ToastHost/index.js';

	let { children } = $props();

	onMount(() => {
		// единый тик времени для всех таймеров
		clockState.start();

		// тема из настроек (html[data-theme])
		document.documentElement.dataset.theme = trackerState.settings.theme;

		// PWA: регистрируем service worker только в собранной версии
		if ('serviceWorker' in navigator && import.meta.env.PROD) {
			navigator.serviceWorker.register(`${base}/sw.js`, { scope: `${base}/` }).catch(() => {
				/* офлайн-режим просто не включится — приложение продолжит работать */
			});
		}

		return () => clockState.stop();
	});
</script>

<main class="app-main">
	{@render children()}
</main>

<AppTabBar />
<ToastHost />

<!-- Оверлеи: одна точка правды в uiState, поэтому любые карточки и шапки
     открывают одни и те же формы -->
<ModuleSettingsHost />
{#if uiState.modal === 'child'}
	<ChildEditModal onclose={uiState.close} />
{:else if uiState.modal === 'parent'}
	<ParentEditModal onclose={uiState.close} />
{:else if uiState.modal === 'auth'}
	<AuthModal onclose={uiState.close} />
{/if}
