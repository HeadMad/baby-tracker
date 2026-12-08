<script>
	/**
	 * RemindersCard — модуль «Напоминания» на экране родителей.
	 *
	 * Устроен как аптечка: список того, что заведено, отметка «сделано» и удаление.
	 * Раньше напоминания создавались в шторке колокольчика — то есть в интерфейсе,
	 * который должен только показывать. Теперь создание живёт здесь, в модуле,
	 * а колокольчик в шапке остаётся списком уведомлений.
	 *
	 * Время берём локальное, храним ISO: день считается по локальной дате, а сравнивать
	 * записи между устройствами нужно в одном формате.
	 */
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import { trackerState, toastState } from '$lib/svelte/state/index.js';
	import { fmtT, fmtDateHuman, eventDay, todayStr } from '$lib/js/Date/index.js';

	let { instance = null, title = null, cardId = '' } = $props();

	let text = $state('');
	let at = $state('');

	const heading = $derived(title || instance?.settings?.title || 'Напоминания');

	const list = $derived(
		[...trackerState.db.reminders].sort((a, b) => new Date(a.time) - new Date(b.time))
	);

	const dayLabel = (iso) => {
		const day = eventDay(iso);
		return day === todayStr() ? 'Сегодня' : fmtDateHuman(day);
	};

	/** Собираем ISO из сегодняшней даты и времени из поля */
	function buildTime() {
		const [h, m] = (at || '').split(':').map(Number);
		const d = new Date();
		if (Number.isFinite(h) && Number.isFinite(m)) d.setHours(h, m, 0, 0);
		return d.toISOString();
	}

	function add() {
		if (!text.trim()) {
			toastState.push('Введите название напоминания', 'warn');
			return;
		}
		trackerState.addReminder({ title: text.trim(), time: buildTime(), repeat: 'once' });
		toastState.push('Напоминание добавлено', 'ok');
		text = '';
		at = '';
	}
</script>

<UiCard title={heading} icon="bell" collapsible {cardId}>
	{#snippet aside()}
		<span class="muted">Всего: {list.length}</span>
	{/snippet}

	<div class="add-row">
		<input
			class="input"
			bind:value={text}
			placeholder="Витамин D, приём врача"
			maxlength="80"
			onkeydown={(e) => e.key === 'Enter' && add()}
		/>
		<input class="input time" type="time" bind:value={at} aria-label="Время" />
		<UiButton variant="soft" icon="plus" onclick={add} label="Добавить" />
	</div>

	{#if list.length}
		<ul class="list">
			{#each list as r (r.id)}
				<li class:done={r.done}>
					<button
						class="check"
						onclick={() => trackerState.setReminderDone(r.id, !r.done)}
						aria-label="Отметить выполненным"
					>
						{#if r.done}<UiIcon name="check" size={14} />{/if}
					</button>
					<span class="txt">{r.title}</span>
					<span class="when muted">{dayLabel(r.time)} · {fmtT(r.time)}</span>
					<button
						class="del"
						onclick={() => trackerState.removeReminder(r.id)}
						aria-label="Удалить"
					>
						<UiIcon name="trash" size={14} />
					</button>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="muted empty">Пока пусто — добавьте первое напоминание.</p>
	{/if}
</UiCard>

<style>
	.add-row {
		display: flex;
		gap: var(--sp-3);
		margin-bottom: var(--sp-5);
	}
	.add-row .input {
		flex: 1;
		min-width: 0;
	}
	.add-row .time {
		flex: 0 0 96px;
		width: 96px;
	}
	.list {
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
	}
	li {
		display: flex;
		align-items: center;
		gap: var(--sp-4);
		padding: var(--sp-4);
		border-radius: var(--r-md);
		background: var(--card2);
	}
	li.done .txt {
		text-decoration: line-through;
		opacity: 0.55;
	}
	.check {
		width: 24px;
		height: 24px;
		border-radius: 50%;
		border: 1.5px solid var(--border);
		background: transparent;
		color: var(--mint);
		display: grid;
		place-items: center;
		flex-shrink: 0;
		cursor: pointer;
	}
	.txt {
		flex: 1;
		min-width: 0;
		font-size: var(--fs-md);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.when {
		font-size: var(--fs-xs);
		flex-shrink: 0;
	}
	.del {
		border: none;
		background: transparent;
		color: var(--dim);
		width: 28px;
		height: 28px;
		display: grid;
		place-items: center;
		cursor: pointer;
		flex-shrink: 0;
	}
	.empty {
		line-height: 1.45;
	}
</style>
