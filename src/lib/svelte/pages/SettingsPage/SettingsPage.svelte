<script>
	/**
	 * SettingsPage — меню настроек.
	 *
	 * Первый экран ничего не конструирует сам: он только разводит по разделам. Тяжёлые экраны
	 * уехали каждый на свою страницу — модули детей и родителей (`/settings/children/`,
	 * `/settings/parents/`, одна страница с табами) и инструменты шапки (`/settings/tools/`).
	 * Блок статистики не настраивается вовсе: страница дневника собирается сама.
	 *
	 * Здесь остаётся то, что не про модули: вход в разделы, тема (иконка в шапке),
	 * синхронизация и работа с данными.
	 *
	 * Разделы — карточки `UiSection`: смысловой блок отделён не только воздухом, но и фоном, а
	 * название живёт плашкой в шапке блока. Обводки нет ни у карточки, ни у плашки — только
	 * --card и --card2: рамки поверх фона делали экран набором вложенных коробок.
	 *
	 * Тема переехала из карточки «Данные» в шапку страницы: одна иконка, клик переключает
	 * тёмная → светлая → системная. Это настройка на один тап, держать её в списке кнопок было незачем.
	 */
	import { base } from '$app/paths';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiSection from '$lib/svelte/ui/UiSection/index.js';
	import AppHeader from '$lib/svelte/features/AppHeader/index.js';
	import { trackerState, toastState, noiseState, uiState, updateState, notifyState, authState } from '$lib/svelte/state/index.js';
	import { THEMES, applyTheme, nextTheme, themeIcon } from '$lib/js/Theme/index.js';

	let fileInput;

	const settings = $derived(trackerState.settings);
	const auth = $derived(authState);
	const kids = $derived(trackerState.children);
	const parent = $derived(trackerState.parent);

	/** Состояние внешних уведомлений: разрешение и счётчик пропущенного */
	const notifyPermission = $derived(notifyState.permission);

	const notifyText = $derived(
		notifyPermission === 'granted'
			? { title: 'Включены', hint: 'Пропущенное придёт в шторку, а его число — на иконке приложения' }
			: notifyPermission === 'denied'
				? { title: 'Запрещены', hint: 'Разрешите уведомления в настройках браузера или системы' }
				: notifyPermission === 'unsupported'
					? { title: 'Не поддерживаются', hint: 'Этот браузер не умеет показывать уведомления' }
					: { title: 'Выключены', hint: 'Пропущенный приём или напоминание — вне приложения, на иконке' }
	);

	/** Пункты меню: куда идём и что там внутри. Имена профилей — вместо счётчика «3» */
	const items = $derived([
		{
			href: `${base}/settings/children/`,
			icon: 'baby',
			label: 'Дети',
			meta: kids.length ? kids.map((k) => k.name).join(', ') : 'карточки и их порядок'
		},
		{
			href: `${base}/settings/parents/`,
			icon: 'mom',
			label: 'Родители',
			meta: parent?.name || 'карточки и их порядок'
		},
		{
			href: `${base}/settings/tools/`,
			icon: 'sliders',
			label: 'Инструменты в шапке',
			meta: 'белый шум и колокольчик, слева направо'
		}
	]);

	/** Клик по иконке: тёмная → светлая → системная → тёмная */
	function cycleTheme() {
		const next = nextTheme(settings.theme);
		trackerState.patchSettings({ theme: next });
		applyTheme(next);
	}

	/* Тема — действие страницы в шапке: та же круглая кнопка, что и колокольчик */
	const themeAction = $derived({
		icon: themeIcon(settings.theme),
		label: `Тема: ${THEMES[settings.theme]?.label ?? 'Тёмная'}, переключить`,
		onclick: cycleTheme
	});

	function importFile(e) {
		const file = e.currentTarget.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = () => {
			const res = trackerState.importBackup(String(reader.result));
			if (res.ok) {
				applyTheme(trackerState.settings.theme);
				toastState.push('Бэкап восстановлен', 'ok');
			} else {
				toastState.push(`Не удалось прочитать файл: ${res.error}`, 'warn');
			}
		};
		reader.readAsText(file);
		e.currentTarget.value = '';
	}

	function reset() {
		if (typeof confirm === 'function' && !confirm('Удалить все записи без возможности восстановления?')) return;
		trackerState.resetAll();
		noiseState.stop();
		toastState.push('Все данные удалены', 'info');
	}
</script>

<AppHeader title="Настройки" action={themeAction} />

<div class="page-enter">
	<!-- Обновление сборки ждёт нажатия: молча ничего не подменяем, иначе открытая
	     страница останется на старом коде и может запросить несуществующий чанк -->
	{#if updateState.ready}
		<div class="update-card">
			<span class="u-ico"><UiIcon name="download" size={18} /></span>
			<div class="u-txt">
				<strong>Вышла новая версия</strong>
				<span class="muted">Обновитесь, чтобы получить свежие экраны и исправления</span>
			</div>
			<UiButton variant="primary" small disabled={updateState.busy} onclick={() => updateState.apply()}>
				{updateState.busy ? 'Обновляем…' : 'Обновить'}
			</UiButton>
		</div>
	{/if}

	<p class="lead muted">
		Приложение собирается как конструктор: что показывать на экранах детей и родителей и какие кнопки держать
		в шапке.
	</p>

	<UiSection title="Что настроить">
		<div class="menu">
			{#each items as item (item.href)}
				<a class="menu-row" href={item.href}>
					<span class="m-icon"><UiIcon name={item.icon} size={17} /></span>
					<span class="m-txt">
						<strong>{item.label}</strong>
						<span class="muted">{item.meta}</span>
					</span>
					<UiIcon name="chevron" size={16} />
				</a>
			{/each}
		</div>
	</UiSection>

	<UiSection title="Синхронизация">
		{#if auth.user}
			<div class="auth-row">
				<span class="dot on"></span>
				<div>
					<strong>Вход выполнен</strong>
					<p class="muted">
						{auth.telegramOnly ? 'аккаунт Telegram' : auth.email || 'аккаунт'}
						{#if auth.methods.length}· {auth.methods.map((m) => (m === 'email' ? 'почта' : m)).join(', ')}{/if}
					</p>
				</div>
			</div>
			<UiButton variant="ghost" icon="x" block onclick={() => authState.signOut()}>Выйти</UiButton>
		{:else}
			<div class="auth-row">
				<span class="dot"></span>
				<div>
					<strong>Только это устройство</strong>
					<p class="muted">Данные в IndexedDB браузера, сети нет</p>
				</div>
			</div>
			<UiButton variant="soft" icon="shield" block onclick={() => uiState.openAuth()}>
				Войти: почта, Telegram или Google
			</UiButton>
		{/if}
	</UiSection>

	<UiSection title="Уведомления" meta={notifyState.missed ? `пропущено: ${notifyState.missed}` : ''}>
		<div class="auth-row">
			<span class="dot" class:on={notifyPermission === 'granted'}></span>
			<div>
				<strong>{notifyText.title}</strong>
				<p class="muted">{notifyText.hint}</p>
			</div>
		</div>
		{#if notifyState.requestable}
			<UiButton
				variant="soft"
				icon="bell"
				block
				disabled={notifyState.pending}
				onclick={() => notifyState.enable()}
			>
				{notifyState.pending ? 'Спрашиваем…' : 'Включить уведомления'}
			</UiButton>
		{/if}
	</UiSection>

	<UiSection title="Данные">
		<div class="data-actions">
			<UiButton
				variant="secondary"
				icon="download"
				block
				onclick={() => trackerState.exportBackup()}
			>
				Скачать бэкап (JSON)
			</UiButton>
			<UiButton
				variant="secondary"
				icon="upload"
				block
				onclick={() => fileInput?.click()}
			>
				Восстановить из файла
			</UiButton>
			<input
				bind:this={fileInput}
				type="file"
				accept=".json"
				style="display: none"
				onchange={importFile}
			/>
			<UiButton variant="danger" icon="trash" block onclick={reset}>
				Удалить все данные
			</UiButton>
		</div>
	</UiSection>
</div>

<style>
	/* Разделы друг от друга отделяет только воздух — это и есть вся группировка.
	   32px против 10px внутри раздела: глаз читает границу группы по величине просвета */
	.page-enter {
		display: flex;
		flex-direction: column;
		gap: var(--sp-16);
		padding-bottom: var(--sp-16);
	}
	.lead {
		font-size: var(--fs-md);
		line-height: var(--lh-relaxed);
		margin: 0;
	}

	/* Карточка обновления: не UiSection, потому что это не раздел настроек, а разовое
	   сообщение о том, что его действие лежит ниже. Тонированный фон вместо рамки —
	   в приложении нет обводок, границу держит акцентный цвет */
	.update-card {
		display: flex;
		align-items: center;
		gap: var(--sp-4);
		padding: var(--sp-5) var(--btn-px-sm);
		border-radius: var(--r-lg);
		background: var(--accent-soft);
	}
	.u-ico {
		width: 32px;
		height: 32px;
		flex-shrink: 0;
		border-radius: var(--r-sm);
		display: grid;
		place-items: center;
		background: color-mix(in srgb, var(--accent) 22%, transparent);
		color: var(--accent);
	}
	.u-txt {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.u-txt strong {
		font-size: var(--fs-md);
		font-weight: 600;
	}
	.u-txt .muted {
		font-size: var(--fs-sm);
	}

	/* ── Меню: те же строки, что раньше были у инструментов — иконка, подпись с пояснением, шеврон ── */
	.menu {
		display: flex;
		flex-direction: column;
	}
	/* Строки меню — тоже без плашек: разделители вместо фона, как в системных настройках */
	.menu-row {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		/* Строка-кнопка: боковой отступ не меньше вертикального */
		padding: var(--sp-5) var(--btn-px-sm);
		background: transparent;
		border-bottom: 1px solid var(--border);
		color: var(--text);
		text-decoration: none;
		transition: background var(--dur-fast) ease;
	}
	.menu-row:last-child {
		border-bottom: none;
	}
	.menu-row:active {
		background: var(--card2);
	}
	.m-icon {
		width: 32px;
		height: 32px;
		border-radius: var(--r-sm);
		display: grid;
		place-items: center;
		background: var(--card2);
		color: var(--dim);
		flex-shrink: 0;
	}
	.m-txt {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.m-txt strong {
		font-size: var(--fs-md);
		font-weight: 600;
	}
	.m-txt .muted {
		font-size: var(--fs-sm);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	/* У строки нет своих вертикальных полей: расстояния задаёт gap раздела, иначе кнопка
	   под ней жмётся к тексту вдвое плотнее, чем остальные пары на странице */
	.auth-row {
		display: flex;
		align-items: center;
		gap: var(--sp-4);
	}
	.dot {
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: var(--dim);
	}
	.dot.on {
		background: var(--ok);
		box-shadow: 0 0 0 4px color-mix(in srgb, var(--ok) 20%, transparent);
	}
	.auth-row strong {
		font-size: var(--fs-md);
		color: var(--text);
	}
	.auth-row .muted {
		font-size: var(--fs-sm);
		margin-top: 2px;
	}
	.data-actions {
		display: flex;
		flex-direction: column;
		gap: var(--sp-6);
	}
</style>
