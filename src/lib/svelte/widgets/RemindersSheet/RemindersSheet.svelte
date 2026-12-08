<script>
	import UiSheet from '$lib/svelte/ui/UiSheet/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import { trackerState, toastState } from '$lib/svelte/state/index.js';
	import { fmtT, fmtDateHuman, eventDay, todayStr } from '$lib/js/Date/index.js';

	let { open = $bindable(false) } = $props();

	let title = $state('');
	let time = $state('');
	let repeat = $state('once');

	const list = $derived(
		[...trackerState.db.reminders].sort((a, b) => new Date(a.time) - new Date(b.time))
	);

	/** Значение по умолчанию для input[type=datetime-local]: сейчас + 1 час, в локальном времени */
	function defaultTime() {
		const d = new Date(Date.now() + 3600 * 1000);
		const pad = (n) => String(n).padStart(2, '0');
		return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
	}

	$effect(() => {
		if (open && !time) time = defaultTime();
	});

	function add() {
		if (!title.trim()) {
			toastState.push('Введите название напоминания', 'warn');
			return;
		}
		if (!time) {
			toastState.push('Укажите время', 'warn');
			return;
		}
		trackerState.addReminder({ title: title.trim(), time: new Date(time).toISOString(), repeat });
		toastState.push('Напоминание создано', 'ok');
		title = '';
		time = defaultTime();
		repeat = 'once';
	}

	const dayLabel = (iso) => {
		const day = eventDay(iso);
		return day === todayStr() ? 'Сегодня' : fmtDateHuman(day);
	};
</script>

<UiSheet bind:open title="Напоминания" description="Колокольчик показывает то, что уже наступило. Напоминания приходят системным уведомлением, пока приложение открыто.">
	<div class="form">
		<label class="field">
			<span>Что напомнить</span>
			<input class="input" bind:value={title} placeholder="Витамин D, вода, приём врача" maxlength="80" />
		</label>
		<label class="field">
			<span>Когда</span>
			<input class="input" type="datetime-local" bind:value={time} />
		</label>
		<div class="field">
			<span>Повтор</span>
			<div class="rep">
				<button class:active={repeat === 'once'} onclick={() => (repeat = 'once')}>Один раз</button>
				<button class:active={repeat === 'daily'} onclick={() => (repeat = 'daily')}>Каждый день</button>
			</div>
		</div>
		<UiButton variant="primary" icon="plus" block onclick={add}>Добавить</UiButton>
	</div>

	{#if list.length}
		<h3 class="sec">Запланировано</h3>
		<ul class="list">
			{#each list as r (r.id)}
				<li class:done={r.done}>
					<button class="mark" onclick={() => trackerState.setReminderDone(r.id, !r.done)} aria-label="Отметить выполненным">
						<UiIcon name={r.done ? 'check' : 'clock'} size={18} />
					</button>
					<div class="txt">
						<strong>{r.title}</strong>
						<span class="muted">{dayLabel(r.time)} · {fmtT(r.time)}{r.repeat === 'daily' ? ' · ежедневно' : ''}</span>
					</div>
					<button class="del" onclick={() => trackerState.removeReminder(r.id)} aria-label="Удалить напоминание">
						<UiIcon name="trash" size={18} />
					</button>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="hint">Пока ничего не запланировано.</p>
	{/if}
</UiSheet>

<style>
	.form {
		display: flex;
		flex-direction: column;
		gap: var(--sp-6);
	}
	.rep {
		display: flex;
		gap: var(--sp-4);
	}
	.rep button {
		flex: 1;
		min-height: var(--tap);
		border-radius: var(--r-md);
		background: var(--card2);
		border: 1px solid var(--border);
		color: var(--dim);
		font-weight: 600;
		font-size: var(--fs-md);
	}
	.rep button.active {
		background: var(--accent-soft);
		border-color: var(--accent);
		color: var(--accent);
	}
	.sec {
		margin: var(--sp-8) 0 var(--sp-4);
		font-size: var(--fs-sm);
		font-weight: 800;
		color: var(--dim);
		text-transform: uppercase;
		letter-spacing: 0.8px;
	}
	.list {
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
	}
	.list li {
		display: flex;
		align-items: center;
		gap: var(--sp-5);
		padding: var(--sp-4) 0;
		border-top: 1px solid var(--border);
	}
	.list li.done .txt {
		opacity: 0.5;
		text-decoration: line-through;
	}
	.txt {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.txt strong {
		font-size: var(--fs-md);
		font-weight: 600;
	}
	.mark,
	.del {
		width: var(--tap-sm);
		height: var(--tap-sm);
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: var(--card2);
		color: var(--dim);
		flex-shrink: 0;
	}
	.mark :global(svg) {
		color: var(--accent);
	}
</style>
