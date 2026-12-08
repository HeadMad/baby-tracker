<script>
	/**
	 * BellMenu — колокольчик в шапке с попапом уведомлений.
	 *
	 * Раньше колокольчик открывал шторку с формой создания напоминания. Формы здесь
	 * больше нет: напоминания создаются в модуле «Напоминания» на экране родителей,
	 * как препараты в аптечке. Колокольчик показывает только то, что уже есть —
	 * список и то, что наступило.
	 *
	 * Колокольчик не является модулем: его нельзя выключить в настройках, потому что
	 * это часть шапки, а не карточка.
	 */
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiMenu from '$lib/svelte/ui/UiMenu/index.js';
	import { trackerState } from '$lib/svelte/state/index.js';
	import { fmtT, fmtDateHuman, eventDay, todayStr } from '$lib/js/Date/index.js';

	let open = $state(false);

	const pending = $derived(trackerState.pendingReminders.length);

	const list = $derived(
		[...trackerState.db.reminders].sort((a, b) => new Date(a.time) - new Date(b.time))
	);

	const dayLabel = (iso) => {
		const day = eventDay(iso);
		return day === todayStr() ? 'Сегодня' : fmtDateHuman(day);
	};
</script>

<UiMenu bind:open align="end" wide>
	{#snippet trigger({ toggle })}
		<button class="round" onclick={toggle} aria-label="Уведомления" aria-expanded={open}>
			<UiIcon name="bell" size={20} />
			{#if pending > 0}<span class="badge">{pending}</span>{/if}
		</button>
	{/snippet}

	{#snippet content({ close })}
		<div class="pop">
			<h4>Уведомления</h4>
			{#if list.length}
				<ul class="list">
					{#each list as r (r.id)}
						<li class:done={r.done}>
							<button
								class="mark"
								onclick={() => trackerState.setReminderDone(r.id, !r.done)}
								aria-label="Отметить выполненным"
							>
								<UiIcon name={r.done ? 'check' : 'clock'} size={15} />
							</button>
							<span class="txt">
								<strong>{r.title}</strong>
								<em>{dayLabel(r.time)} · {fmtT(r.time)}</em>
							</span>
							<button
								class="del"
								onclick={() => trackerState.removeReminder(r.id)}
								aria-label="Удалить"
							>
								<UiIcon name="x" size={14} />
							</button>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="empty muted">Пока ничего не наступило. Напоминания создаются в модуле «Напоминания» на экране родителей.</p>
			{/if}
		</div>
	{/snippet}
</UiMenu>

<style>
	.round {
		position: relative;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--card2);
		border: none;
		color: var(--text);
		cursor: pointer;
	}
	.round:active {
		transform: scale(0.95);
	}
	.badge {
		position: absolute;
		top: 4px;
		right: 4px;
		min-width: 17px;
		height: 17px;
		padding: 0 4px;
		border-radius: 9px;
		background: var(--accent);
		color: var(--on-accent);
		font-size: 10px;
		font-weight: 700;
		display: grid;
		place-items: center;
	}
	.pop {
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
	}
	h4 {
		font-size: var(--fs-sm);
		font-weight: 700;
		color: var(--dim);
		padding: var(--sp-2) var(--sp-3) 0;
	}
	.list {
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 2px;
		max-height: 46vh;
		overflow-y: auto;
	}
	li {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		padding: var(--sp-3);
		border-radius: var(--r-sm);
	}
	li.done {
		opacity: 0.5;
	}
	li.done .txt strong {
		text-decoration: line-through;
	}
	.mark,
	.del {
		width: 28px;
		height: 28px;
		display: grid;
		place-items: center;
		border-radius: 50%;
		border: none;
		background: transparent;
		color: var(--dim);
		cursor: pointer;
		flex-shrink: 0;
	}
	.mark {
		background: var(--card2);
	}
	.txt {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}
	.txt strong {
		font-size: var(--fs-md);
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.txt em {
		font-style: normal;
		font-size: var(--fs-xs);
		color: var(--dim);
	}
	.empty {
		padding: var(--sp-4) var(--sp-3) var(--sp-5);
		line-height: 1.45;
	}
</style>
