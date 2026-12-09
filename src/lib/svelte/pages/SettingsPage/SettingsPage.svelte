<script>
	/**
	 * SettingsPage — конструктор приложения.
	 *
	 * Четыре блока модулей: общие (шапка), дети, родители, статистика. В каждом —
	 * строки со свитчерами, перетаскиванием и настройками в спойлере. Внизу — только
	 * то, что не относится к модулям: профили, синхронизация, бэкап, сброс.
	 *
	 * Тема переехала из карточки «Данные» в шапку страницы: одна иконка, клик по ней
	 * переключает тёмная → светлая → системная. Это настройка на один тап, держать
	 * её в списке кнопок было незачем.
	 */
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import ModuleList from '$lib/svelte/features/ModuleList/index.js';
	import { trackerState, toastState, noiseState, uiState } from '$lib/svelte/state/index.js';
	import { BLOCK_ORDER } from '$lib/js/Modules/index.js';
	import { THEMES, applyTheme, nextTheme, themeIcon } from '$lib/js/Theme/index.js';

	let fileInput;

	const settings = $derived(trackerState.settings);
	const auth = $derived(trackerState.auth);
	const kids = $derived(trackerState.children);
	const adults = $derived(trackerState.parents);

	/** Клик по иконке: тёмная → светлая → системная → тёмная */
	function cycleTheme() {
		const next = nextTheme(settings.theme);
		trackerState.patchSettings({ theme: next });
		applyTheme(next);
	}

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

<div class="page-enter">
	<div class="page-head">
		<h2 class="page-title">Настройки</h2>
		<button
			class="theme-btn"
			onclick={cycleTheme}
			title="Тема: {THEMES[settings.theme]?.label ?? 'Тёмная'}"
			aria-label="Тема: {THEMES[settings.theme]?.label ?? 'Тёмная'}, переключить"
		>
			<UiIcon name={themeIcon(settings.theme)} size={20} />
		</button>
	</div>
	<p class="lead muted">
		Приложение собирается как конструктор: включите модули, перетащите их в нужном
		порядке — так они и встанут на страницах.
	</p>

	<div class="blocks-stack">
		{#each BLOCK_ORDER as block (block)}
			<ModuleList {block} />
		{/each}
	</div>

	<UiCard title="Профили" icon="mom">
		<div class="people">
			<button class="person" onclick={() => uiState.openChild(kids[0]?.id)}>
				<span class="p-txt">
					<strong>Дети</strong>
					<span class="muted">{kids.length} · {kids.map((k) => k.name).join(', ')}</span>
				</span>
				<UiIcon name="chevron" size={16} />
			</button>
			<button class="person" onclick={() => uiState.openParent(adults[0]?.id)}>
				<span class="p-txt">
					<strong>Родители</strong>
					<span class="muted">{adults.length} · {adults.map((p) => p.name).join(', ')}</span>
				</span>
				<UiIcon name="chevron" size={16} />
			</button>
		</div>
		<p class="hint">
			Добавлять и редактировать профили удобнее из шапки соответствующего экрана —
			там же переключение между детьми и взрослыми.
		</p>
	</UiCard>

	<UiCard title="Синхронизация" icon="shield">
		{#if auth.status === 'signed'}
			<div class="auth-row">
				<span class="dot on"></span>
				<div>
					<strong>Вход выполнен</strong>
					<p class="muted">{auth.email || 'аккаунт'}</p>
				</div>
			</div>
			<UiButton variant="ghost" icon="x" block onclick={() => trackerState.signOut()}>Выйти</UiButton>
		{:else}
			<div class="auth-row">
				<span class="dot"></span>
				<div>
					<strong>Только это устройство</strong>
					<p class="muted">Данные в localStorage, сети нет</p>
				</div>
			</div>
			<UiButton variant="soft" icon="shield" block onclick={() => uiState.openAuth()}>
				Войти по коду или почте
			</UiButton>
		{/if}
		<p class="hint">
			Общая база для родственников появится на Supabase: вход, приглашение по
			ссылке, синхронизация в реальном времени.
		</p>
	</UiCard>

	<UiCard title="Данные" icon="download">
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
	</UiCard>
</div>

<style>
	.page-enter {
		display: flex;
		flex-direction: column;
		gap: var(--sp-6);
		padding-bottom: var(--sp-12);
	}
	.page-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.page-title {
		font-size: var(--fs-2xl);
		font-weight: 700;
		color: var(--text);
		margin: 0;
	}
	.theme-btn {
		width: 40px;
		height: 40px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--card2);
		border: none;
		color: var(--text);
		cursor: pointer;
	}
	.theme-btn:active {
		transform: scale(0.95);
	}
	.lead {
		font-size: var(--fs-md);
		line-height: var(--lh-relaxed);
		margin: 0;
	}
	.blocks-stack {
		display: flex;
		flex-direction: column;
		gap: var(--sp-6);
		margin-bottom: var(--sp-6);
	}
	.people {
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
	}
	.person {
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: var(--sp-4);
		background: var(--card2);
		border: none;
		border-radius: var(--r-md);
		color: var(--text);
		cursor: pointer;
		text-align: left;
	}
	.person:active {
		filter: brightness(0.95);
	}
	.p-txt {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.p-txt strong {
		font-size: var(--fs-md);
		font-weight: 600;
	}
	.p-txt .muted {
		font-size: var(--fs-sm);
	}
	.auth-row {
		display: flex;
		align-items: center;
		gap: var(--sp-4);
		padding: var(--sp-3) 0 var(--sp-5);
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
		gap: var(--sp-4);
	}
	.hint {
		font-size: var(--fs-sm);
		line-height: var(--lh-relaxed);
		color: var(--dim);
		margin: var(--sp-4) 0 0;
	}
</style>
