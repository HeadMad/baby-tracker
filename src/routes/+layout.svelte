<script>
	import { onMount } from 'svelte';
	import { base } from '$app/paths';
	import '$lib/css/index.css';
	import { trackerState, clockState, uiState } from '$lib/svelte/state/index.js';
	import { applyTheme, watchSystem } from '$lib/js/Theme/index.js';
	import { AppTabBar } from '$lib/svelte/features/index.js';
	import ChildEditModal from '$lib/svelte/features/ChildEditModal/index.js';
	import ParentEditModal from '$lib/svelte/features/ParentEditModal/index.js';
	import AuthModal from '$lib/svelte/features/AuthModal/index.js';
	import ModuleSettingsHost from '$lib/svelte/features/ModuleSettingsHost/index.js';
	import ToastHost from '$lib/svelte/widgets/ToastHost/index.js';
	import HeaderModuleHost from '$lib/svelte/widgets/HeaderModuleHost/index.js';

	let { children } = $props();

	onMount(() => {
		// единый тик времени для всех таймеров
		clockState.start();

		/* Тема (html[data-theme]): 'system' разворачивается в конкретную палитру
		   по настройке ОС — это делает js/Theme, здесь только вызов */
		applyTheme(trackerState.settings.theme);

		// PWA: регистрируем service worker только в собранной версии
		if ('serviceWorker' in navigator && import.meta.env.PROD) {
			navigator.serviceWorker.register(`${base}/sw.js`, { scope: `${base}/` }).catch(() => {
				/* офлайн-режим просто не включится — приложение продолжит работать */
			});
		}

		return () => clockState.stop();
	});

	// системную тему могли переключить в ОС при открытом приложении
	$effect(() => {
		const theme = trackerState.settings.theme;
		applyTheme(theme);
		return watchSystem(theme, () => applyTheme('system'));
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
<HeaderModuleHost />
{#if uiState.modal === 'child'}
	<ChildEditModal onclose={uiState.close} />
{:else if uiState.modal === 'parent'}
	<ParentEditModal onclose={uiState.close} />
{:else if uiState.modal === 'auth'}
	<AuthModal onclose={uiState.close} />
{/if}
