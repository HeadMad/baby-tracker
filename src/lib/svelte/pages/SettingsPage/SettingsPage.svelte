<script>
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiSwitch from '$lib/svelte/ui/UiSwitch/index.js';
	import { trackerState, toastState, noiseState } from '$lib/svelte/state/index.js';
	import { MODULES } from '$lib/js/Db/index.js';
	import { ageLabel } from '$lib/js/Format/index.js';

	let fileInput;

	const settings = $derived(trackerState.settings);
	const modules = $derived(trackerState.modules);
	const age = $derived(ageLabel(settings.birthDate));

	function setName(e) {
		trackerState.patchSettings({ babyName: e.currentTarget.value || 'Малыш' });
	}

	function setBirth(e) {
		const v = e.currentTarget.value;
		if (v) trackerState.patchSettings({ birthDate: v });
	}

	function setGoal(n) {
		trackerState.patchSettings({ waterGoal: n });
	}

	function toggleModule(key) {
		trackerState.toggleModule(key);
		// Белый шум при выключении модуля останавливается
		if (key === 'noise' && !trackerState.modules.noise) noiseState.stop();
	}

	function toggleTheme() {
		const next = settings.theme === 'dark' ? 'light' : 'dark';
		trackerState.patchSettings({ theme: next });
		document.documentElement.dataset.theme = next;
	}

	function importFile(e) {
		const file = e.currentTarget.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = () => {
			const res = trackerState.importBackup(String(reader.result));
			if (res.ok) {
				document.documentElement.dataset.theme = trackerState.settings.theme;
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
	<h2 class="page-title">Настройки</h2>

	<UiCard title="Ребёнок" icon="baby">
		<label class="field">
			<span>Имя</span>
			<input class="input" value={settings.babyName} oninput={setName} maxlength="40" placeholder="Малыш" />
		</label>
		<label class="field">
			<span>Дата рождения</span>
			<input class="input" type="date" value={settings.birthDate} onchange={setBirth} max={new Date().toISOString().slice(0, 10)} />
		</label>
		<p class="muted row">
			<span>Возраст</span>
			<span>{age}</span>
		</p>
		<UiButton variant="ghost" icon="sun" block onclick={toggleTheme}>
			{settings.theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
		</UiButton>
	</UiCard>

	<UiCard title="Активные модули" icon="settings">
		{#each Object.entries(MODULES) as [key, meta] (key)}
			<UiSwitch checked={modules[key]} label={meta.label} onChange={() => toggleModule(key)} />
		{/each}

		{#if modules.water}
			<div class="water-opts">
				<span class="muted">Дневная цель, стаканов</span>
				<div class="goals">
					{#each [6, 8, 10] as g (g)}
						<button class:active={settings.waterGoal === g} onclick={() => setGoal(g)}>{g}</button>
					{/each}
				</div>
				<UiSwitch
					checked={settings.waterRemind}
					label="Напоминать пить воду каждые 2 часа"
					hint="Счётчик — на вкладке «Мама». Напоминание приходит системным уведомлением, пока приложение открыто."
					onChange={() => trackerState.patchSettings({ waterRemind: !settings.waterRemind })}
				/>
			</div>
		{/if}

		<p class="hint">
			Выключенные модули скрываются с вкладок «Ребёнок» и «Мама», из шапки и из ленты дневника.
		</p>
	</UiCard>

	<UiCard title="Данные" icon="shield">
		<UiButton variant="ghost" icon="download" block onclick={() => trackerState.exportBackup()}>
			Скачать бэкап (.json)
		</UiButton>
		<UiButton variant="ghost" icon="upload" block onclick={() => fileInput?.click()}>Загрузить бэкап (.json)</UiButton>
		<input
			bind:this={fileInput}
			type="file"
			accept="application/json,.json"
			onchange={importFile}
			hidden
		/>
		<UiButton variant="danger" icon="trash" block onclick={reset}>Сбросить все данные</UiButton>
		<p class="hint">
			Все записи хранятся только на этом устройстве (localStorage, ключ baby_tracker_db_v1). Делайте бэкап
			перед сменой телефона — в будущем он пригодится и для облачной синхронизации.
		</p>
	</UiCard>
</div>

<style>
	.water-opts {
		display: flex;
		flex-direction: column;
		gap: var(--sp-4);
		padding-top: var(--sp-5);
	}
	.goals {
		display: flex;
		gap: var(--sp-4);
	}
	.goals button {
		flex: 1;
		min-height: var(--tap);
		border-radius: var(--r-md);
		background: var(--card2);
		border: 1px solid var(--border);
		color: var(--dim);
		font-weight: 700;
		font-size: var(--fs-base);
	}
	.goals button.active {
		background: var(--accent-soft);
		border-color: var(--accent);
		color: var(--accent);
	}
</style>
