<script>
	/**
	 * BellMenu — колокольчик в шапке с поповером уведомлений.
	 *
	 * Две вкладки:
	 *   • «Пропущенные» — запланированные, но вовремя не принятые события: приём лекарств,
	 *     напоминания. Вкладка появляется только если такие события есть; бейдж на колокольчике
	 *     считает именно их.
	 *   • «Запланированные» — все предстоящие события.
	 *
	 * Сама лента собирается в `js/Notifications`: компонент не решает, что «просрочено» —
	 * он только рисует и вызывает действия стора.
	 *
	 * Колокольчик не является модулем: его нельзя выключить в настройках, потому что
	 * это часть шапки, а не карточка.
	 */
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiMenu from '$lib/svelte/ui/UiMenu/index.js';
	import { trackerState, toastState, clockState } from '$lib/svelte/state/index.js';
	import { buildBellFeed } from '$lib/js/Notifications/index.js';
	import { fmtT, fmtDateHuman, eventDay, todayStr } from '$lib/js/Date/index.js';
	import { fmtDur } from '$lib/js/Format/index.js';

	let open = $state(false);
	/** 'missed' | 'upcoming' */
	let tab = $state('upcoming');

	const feed = $derived.by(() => {
		/* Тикающее «сейчас» как зависимость: событие переезжает из предстоящих в пропущенные само */
		void clockState.now;
		return buildBellFeed(trackerState.db, clockState.now);
	});

	const missed = $derived(feed.missed);
	const upcoming = $derived(feed.upcoming);
	const hasMissed = $derived(missed.length > 0);
	const list = $derived(tab === 'missed' ? missed : upcoming);

	/* Отметили последнее пропущенное — вкладки больше нет, показываем предстоящие */
	$effect(() => {
		if (tab === 'missed' && !hasMissed) tab = 'upcoming';
	});

	/**
	 * «Очистить пропущенные»: снимаем просроченное с глаз. Приёмы и отметки «выполнено» не
	 * появляются — очистка ничего не записывает в дневник, иначе там оказались бы выдуманные данные.
	 */
	function clearMissed() {
		trackerState.clearMissedNotifications();
		toastState.push('Пропущенные убраны из колокольчика', 'info');
	}

	function toggleSheet(toggle) {
		tab = hasMissed ? 'missed' : 'upcoming';
		toggle();
	}

	/* Отметка из колокольчика пишет приём в дневник — значит, как и в карточках, даём «Отмену» */
	function take(item) {
		trackerState.takeMed(item.owner, item.refId);
		toastState.pushUndo(`${item.title} — приём записан`, () =>
			trackerState.untakeMed(item.owner, item.refId)
		);
	}

	const dayLabel = (iso) => {
		const day = eventDay(iso);
		return day === todayStr() ? 'Сегодня' : fmtDateHuman(day);
	};

	const meta = (item) =>
		[`${dayLabel(item.time)}, ${fmtT(item.time)}`, item.who, item.note].filter(Boolean).join(' · ');
</script>

<UiMenu bind:open align="end" wide>
	{#snippet trigger({ toggle })}
		<button
			class="icon-btn"
			onclick={() => toggleSheet(toggle)}
			aria-label="Уведомления"
			aria-expanded={open}
		>
			<UiIcon name="bell" size={20} />
			{#if hasMissed}
				<span class="dot" aria-hidden="true" title="Есть пропущенные: {missed.length}"></span>
			{/if}
		</button>
	{/snippet}

	{#snippet content()}
		<div class="pop">
			<div class="tabs" role="tablist">
				{#if hasMissed}
					<button
						class="tab"
						class:on={tab === 'missed'}
						role="tab"
						aria-selected={tab === 'missed'}
						onclick={() => (tab = 'missed')}
					>
						Пропущенные <span class="num">{missed.length}</span>
					</button>
				{/if}
				<button
					class="tab"
					class:on={tab === 'upcoming'}
					role="tab"
					aria-selected={tab === 'upcoming'}
					onclick={() => (tab = 'upcoming')}
				>
					Запланированные
					{#if upcoming.length}<span class="num">{upcoming.length}</span>{/if}
				</button>
			</div>

			{#if list.length}
				<ul class="list">
					{#each list as item (item.id)}
						<li>
							{#if item.source === 'med'}
								<button
									class="mark med"
									type="button"
									onclick={(e) => {
										/* Запись исчезает из списка: клик не должен дойти до документа,
										   иначе UiMenu закроет поповер вместе с кнопкой */
										e.stopPropagation();
										take(item);
									}}
									aria-label="Отметить приём"
									title="Отметить приём"
								>
									<UiIcon name="pill" size={15} />
								</button>
							{:else}
								<button
									class="mark"
									type="button"
									onclick={(e) => {
										e.stopPropagation();
										trackerState.setReminderDone(item.refId, true);
									}}
									aria-label="Отметить выполненным"
									title="Отметить выполненным"
								>
									<UiIcon name="check" size={15} />
								</button>
							{/if}

							<span class="txt">
								<strong>{item.title}</strong>
								<em>{meta(item)}</em>
								{#if item.kind === 'missed'}
									<em class="late">Просрочено {fmtDur(item.late)}</em>
								{/if}
							</span>

							{#if item.source === 'reminder'}
								<button
									class="del"
									type="button"
									onclick={(e) => {
										e.stopPropagation();
										trackerState.removeReminder(item.refId);
									}}
									aria-label="Удалить"
									title="Удалить"
								>
									<UiIcon name="x" size={14} />
								</button>
							{/if}
						</li>
					{/each}
				</ul>
			{:else if tab === 'missed'}
				<p class="empty muted">Всё принято вовремя — пропущенных уведомлений нет.</p>
			{:else}
				<p class="empty muted">
					Предстоящих событий нет. Напоминания создаются в модуле «Напоминания» на экране родителей,
					приём лекарств — в модуле «Лекарства».
				</p>
			{/if}

			{#if tab === 'missed' && missed.length}
				<button
					class="clear"
					type="button"
					onclick={(e) => {
						/* Кнопка исчезает вместе со вкладкой — без stopPropagation UiMenu
						   посчитает клик внешним и закроет поповер */
						e.stopPropagation();
						clearMissed();
					}}
				>
					Очистить пропущенные
				</button>
			{/if}
		</div>
	{/snippet}
</UiMenu>

<style>
	.dot {
		position: absolute;
		top: 6px;
		right: 6px;
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background: var(--danger);
		/* Кольцо цвета кнопки: точка не смазывается с иконкой под ней */
		box-shadow: 0 0 0 2px var(--card2);
	}
	.clear {
		width: 100%;
		padding: var(--sp-4) var(--sp-6) var(--sp-3);
		border: none;
		border-top: 1px solid var(--border);
		background: transparent;
		color: var(--dim);
		font-size: var(--fs-sm);
		font-weight: 600;
		cursor: pointer;
	}
	.clear:hover {
		color: var(--text);
	}
	.pop {
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
	}
	.tabs {
		display: flex;
		gap: var(--sp-5);
		padding: 0;
		border-bottom: 1px solid var(--border);
	}
	.tab {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--sp-2);
		padding: var(--sp-4) var(--sp-4) var(--sp-3);
		border: none;
		border-bottom: 2px solid transparent;
		margin-bottom: -1px;
		background: transparent;
		color: var(--dim);
		font-size: var(--fs-sm);
		font-weight: 600;
		white-space: nowrap;
		cursor: pointer;
	}
	.tab.on {
		color: var(--text);
		border-bottom-color: var(--accent);
	}
	.num {
		font-size: var(--fs-xs);
		font-weight: 700;
		color: var(--dim);
	}
	.tab.on .num {
		color: var(--accent);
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
	.mark.med {
		color: var(--accent);
	}
	.txt {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 1px;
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
	.txt em.late {
		color: var(--danger);
	}
	.empty {
		padding: var(--sp-4) var(--sp-3) var(--sp-5);
		line-height: 1.45;
	}
</style>
