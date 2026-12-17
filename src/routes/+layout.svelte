<script>
	import { onMount } from 'svelte';
	import '$lib/css/index.css';
	import { trackerState, clockState, uiState, updateState, notifyState, authState, shareSyncState } from '$lib/svelte/state/index.js';
	import { applyTheme, watchSystem } from '$lib/js/Theme/index.js';
	import { ensurePersisted } from '$lib/js/Persist/index.js';
	import { buildBellFeed } from '$lib/js/Notifications/index.js';
	import { AppTabBar } from '$lib/svelte/features/index.js';
	import ChildEditModal from '$lib/svelte/features/ChildEditModal/index.js';
	import ParentEditModal from '$lib/svelte/features/ParentEditModal/index.js';
	import AuthModal from '$lib/svelte/features/AuthModal/index.js';
	import ShareChildModal from '$lib/svelte/features/ShareChildModal/index.js';
	import ModuleSettingsHost from '$lib/svelte/features/ModuleSettingsHost/index.js';
	import ToastHost from '$lib/svelte/widgets/ToastHost/index.js';

	let { children } = $props();

	onMount(() => {
		// единый тик времени для всех таймеров
		clockState.start();

		/* Единый аккаунт: читаем сессию Supabase и ловим возврат после письма/Google */
		authState.init();

		/* Журнал обновлений ребёнка: фоновая отправка снимков в bt_updates */
		shareSyncState.init();

		/* Тема (html[data-theme]): 'system' разворачивается в конкретную палитру
		   по настройке ОС — это делает js/Theme, здесь только вызов */
		applyTheme(trackerState.settings.theme);

		/* PWA: просим браузер не вычищать IndexedDB, когда ему не хватит места.
		   Без этого iOS/Android вправе удалить базу целиком, не спрашивая. */
		ensurePersisted();

		/* PWA: регистрация service worker и слежение за обновлениями сборки.
		   Новая версия не подхватывается молча — она ждёт кнопки в настройках. */
		updateState.init();

		/* Внешние оповещения: бейдж на иконке и снимок событий для фоновой проверки */
		notifyState.init();

		return () => clockState.stop();
	});

	/* Одна лента на всё: колокольчик рисует buildBellFeed сам, а бейдж и системные
	   уведомления считаются здесь по тому же списку — разойтись они не могут */
	$effect(() => {
		void clockState.now;
		notifyState.sync(buildBellFeed(trackerState.db, clockState.now));
	});

	/* Журнал обновлений: любое изменение базы или вход поднимают отложенную отправку */
	$effect(() => {
		void trackerState.revision;
		void authState.user;
		shareSyncState.tick(trackerState.revision);
	});

	$effect(() => {
		if (!authState.ready) return;
		if (authState.user) {
			void shareSyncState.refresh();
		} else {
			shareSyncState.reset();
		}
	});

	/* Красная точка у «Настроек» в нижней панели: там ждёт карточка об обновлении */
	const badges = $derived(updateState.ready ? { settings: true } : {});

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

<AppTabBar {badges} />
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
{:else if uiState.modal === 'share'}
	<ShareChildModal onclose={uiState.close} />
{/if}
