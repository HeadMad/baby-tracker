<script>
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiSheet from '$lib/svelte/ui/UiSheet/index.js';
	import { trackerState, toastState } from '$lib/svelte/state/index.js';
	import { fmtT } from '$lib/js/Date/index.js';

	let { owner = 'child', title = null, cardId = '' } = $props();

	let sheetOpen = $state(false);
	let name = $state('');
	let dose = $state('');
	let schedule = $state('');

	const isParent = $derived(owner === 'parent' || owner === 'mom');
	const meds = $derived(trackerState.meds(owner));
	const logs = $derived(trackerState.medLogsToday(owner));

	function lastTaken(medId) {
		const logs = trackerState.db.medLogs.filter((l) => l.medId === medId && l.owner === owner);
		if (!logs.length) return null;
		return logs.sort((a, b) => new Date(b.time) - new Date(a.time))[0].time;
	}

	function take(med) {
		trackerState.takeMed(owner, med.id);
		toastState.push(`${med.name} — приём записан`, 'ok');
	}

	function save() {
		if (!name.trim()) {
			toastState.push('Введите название препарата', 'warn');
			return;
		}
		trackerState.addMed(owner, { name: name.trim(), dose: dose.trim(), schedule: schedule.trim() });
		toastState.push('Препарат добавлен', 'ok');
		name = '';
		dose = '';
		schedule = '';
		sheetOpen = false;
	}

	function remove(med) {
		trackerState.removeMed(owner, med.id);
		toastState.push(`«${med.name}» удалён`, 'info');
	}
</script>

<UiCard title={title ?? (isParent ? 'Лекарства' : 'Лекарства / Витамины')} icon="pill" collapsible {cardId}>
	{#snippet aside()}
		<span class="muted">Сегодня: {logs.length}</span>
	{/snippet}

	{#if meds.length}
		<ul class="med-list">
			{#each meds as med (med.id)}
				{@const taken = lastTaken(med.id)}
				<li class="med">
					<div class="med-info">
						<span class="med-name">{med.name}</span>
						{#if med.dose || med.schedule}
							<span class="muted">{[med.dose, med.schedule].filter(Boolean).join(' · ')}</span>
						{/if}
						{#if taken}<span class="med-taken">Последний приём: {fmtT(taken)}</span>{/if}
					</div>
					<div class="med-actions">
						<button class="take" onclick={() => take(med)}>
							<UiIcon name="check" size={16} />
							'Принял'
						</button>
						<button class="del" onclick={() => remove(med)} aria-label="Удалить препарат">
							<UiIcon name="trash" size={16} />
						</button>
					</div>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="muted">Список пуст — добавьте препарат, чтобы фиксировать приёмы одним нажатием.</p>
	{/if}

	<UiButton variant="ghost" icon="plus" block small onclick={() => (sheetOpen = true)}>
		{isParent ? 'Добавить препарат' : 'Добавить лекарство'}
	</UiButton>

	<p class="hint">
		Кнопка «Принял» фиксирует точное время приёма. При добавлении можно
		указать дозировку и расписание — оно станет напоминанием в колокольчике.
	</p>
</UiCard>

<UiSheet bind:open={sheetOpen} title={isParent ? 'Новый препарат' : 'Новое лекарство ребёнка'}>
	<label class="field">
		<span>Название</span>
		<input class="input" bind:value={name} placeholder="Например, витамин D3" />
	</label>
	<label class="field">
		<span>Дозировка</span>
		<input class="input" bind:value={dose} placeholder="1 капля / 200 мг" />
	</label>
	<label class="field">
		<span>Расписание (необязательно)</span>
		<input class="input" bind:value={schedule} placeholder="каждое утро" />
	</label>
	{#snippet footer()}
		<UiButton variant="primary" block onclick={save}>Сохранить</UiButton>
		<UiButton variant="ghost" block onclick={() => (sheetOpen = false)}>Отмена</UiButton>
	{/snippet}
</UiSheet>

<style>
	.med-list {
		display: flex;
		flex-direction: column;
		gap: var(--sp-4);
		margin-bottom: var(--sp-6);
	}
	.med {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--sp-5);
		padding: var(--sp-5) var(--sp-6);
		border-radius: var(--r-md);
		background: var(--card2);
		border: 1px solid var(--border);
	}
	.med-info {
		display: flex;
		flex-direction: column;
		gap: 1px;
		min-width: 0;
	}
	.med-name {
		font-weight: 700;
		font-size: var(--fs-md);
	}
	.med-taken {
		font-size: var(--fs-xs);
		color: var(--accent);
		font-weight: 600;
	}
	.med-actions {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		flex-shrink: 0;
	}
	.take {
		display: inline-flex;
		align-items: center;
		gap: var(--sp-2);
		min-height: 40px;
		padding: 0 var(--sp-5);
		border-radius: var(--r-sm);
		background: var(--accent-soft);
		color: var(--accent);
		font-size: var(--fs-sm);
		font-weight: 700;
	}
	.del {
		width: 40px;
		height: 40px;
		display: grid;
		place-items: center;
		border-radius: var(--r-sm);
		color: var(--dim);
	}
</style>
