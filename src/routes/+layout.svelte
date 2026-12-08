<script>
	import { onMount } from 'svelte';
	import { base } from '$app/paths';
	import '$lib/css/index.css';
	import { trackerState, clockState, noiseState } from '$lib/svelte/state/index.js';
	import { BabyHeader, AppTabBar } from '$lib/svelte/features/index.js';
	import { NoiseSheet, ToastHost, RemindersSheet } from '$lib/svelte/widgets/index.js';

	let { children } = $props();

	let noiseOpen = $state(false);
	let bellOpen = $state(false);

	const settings = $derived(trackerState.settings);
	const pending = $derived(trackerState.pendingReminders.length);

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

	function toggleNoise() {
		// первый клик в шапке и открывает панель, и запускает звук выбранного типа
		noiseOpen = true;
		if (!noiseState.playing) noiseState.play();
	}
</script>

<BabyHeader
	name={settings.babyName}
	birthDate={settings.birthDate}
	noiseOn={noiseState.playing}
	showNoise={trackerState.modules.noise}
	showBell={trackerState.modules.bell}
	bellCount={pending}
	onNoise={toggleNoise}
	onBell={() => (bellOpen = true)}
/>

<main class="app-main">
	{@render children()}
</main>

<AppTabBar />
<ToastHost />
<NoiseSheet bind:open={noiseOpen} />
<RemindersSheet bind:open={bellOpen} />
