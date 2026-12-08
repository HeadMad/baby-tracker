<script>
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import { trackerState, toastState, clockState } from '$lib/svelte/state/index.js';
	import { collectDayEvents, daySummary } from '$lib/js/Diary/diary.js';
	import { buildDoctorReport } from '$lib/js/Report/report.js';
	import { fmtDateHuman, lastDays, todayStr, dateRu } from '$lib/js/Date/index.js';
	import { fmtDur } from '$lib/js/Format/index.js';

	let day = $state(todayStr());
	const days = lastDays(7);

	// clockState.now нужен как зависимость: сводка «на сегодня» должна обновляться
	const events = $derived.by(() => {
		void clockState.now;
		return collectDayEvents(trackerState.db, day);
	});
	const summary = $derived.by(() => {
		void clockState.now;
		return daySummary(trackerState.db, day);
	});

	const child = $derived(trackerState.activeChild);
	const statModules = $derived(trackerState.pageModules('stats'));
	const showSummary = $derived(statModules.some((m) => m.type === 'summary'));
	const showTimeline = $derived(statModules.some((m) => m.type === 'timeline'));

	const stats = $derived([
		{ label: 'Сон', value: fmtDur(summary.sleepMs), icon: 'moon', tone: 'lav' },
		{ label: 'Кормлений', value: String(summary.feeds), icon: 'breast', tone: 'accent' },
		{ label: 'Подгузников', value: String(summary.diapers), icon: 'diaper', tone: 'mint' },
		{ label: 'Симптомов', value: String(summary.symptoms), icon: 'warn', tone: 'danger' }
	]);

	async function copyReport() {
		const text = buildDoctorReport(trackerState.db, 3);
		try {
			await navigator.clipboard.writeText(text);
			toastState.push('Отчёт скопирован — вставьте в сообщение врачу', 'ok');
		} catch {
			toastState.push('Не удалось скопировать. Проверьте разрешения браузера', 'warn');
		}
	}
</script>

<div class="page-enter">
	<h2 class="page-title">Дневник</h2>
	<p class="lead muted" style="margin: -6px 4px 14px;">{child?.name || 'Малыш'}</p>

	<div class="days" role="tablist" aria-label="Выбор дня">
		{#each days as d (d)}
			<button
				role="tab"
				aria-selected={d === day}
				class:active={d === day}
				onclick={() => (day = d)}
			>
				<span class="dow">{new Date(d + 'T12:00:00').toLocaleDateString('ru-RU', { weekday: 'short' })}</span>
				<span class="num">{new Date(d + 'T12:00:00').getDate()}</span>
			</button>
		{/each}
	</div>

	{#if showSummary}
	<div class="stats">
		{#each stats as s (s.label)}
			<div class="stat">
				<span class="stat-ic tone-{s.tone}"><UiIcon name={s.icon} size={18} /></span>
				<strong>{s.value}</strong>
				<span class="muted">{s.label}</span>
			</div>
		{/each}
	</div>
	{/if}

	{#if showTimeline}
	<UiCard title={day === todayStr() ? 'Сегодня' : fmtDateHuman(day)} icon="book">
		{#snippet aside()}
			<span class="muted">{events.length} событий</span>
		{/snippet}

		{#if events.length}
			<ul class="feed">
				{#each events as e (e.id)}
					<li>
						<span class="ic tone-{e.tone}"><UiIcon name={e.icon} size={16} /></span>
						<div class="body">
							<div class="head">
								<strong>{e.title}</strong>
								<span class="muted mono">{e.time}</span>
							</div>
							{#if e.detail}<span class="detail muted">{e.detail}</span>{/if}
						</div>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="hint">За этот день записей нет.</p>
		{/if}
	</UiCard>
	{/if}

	<UiCard title="Отчёт для педиатра" icon="chart">
		<p class="hint top">
			Собирает данные за последние 3 дня: сон, кормления, подгузники, стул, симптомы, лекарства и реакции
			на новые продукты родителя. Отчёт копируется в буфер обмена — вставьте его в заметки или сообщение врачу.
		</p>
		<UiButton variant="mint" icon="copy" block onclick={copyReport}>Скопировать отчёт для педиатра</UiButton>
	</UiCard>
</div>

<style>
	.days {
		display: flex;
		gap: var(--sp-3);
		margin-bottom: var(--sp-6);
		overflow-x: auto;
		padding-bottom: var(--sp-2);
		scrollbar-width: none;
	}
	.days::-webkit-scrollbar {
		display: none;
	}
	.days button {
		flex: 1 0 auto;
		min-width: 52px;
		min-height: 62px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		border-radius: var(--r-md);
		background: var(--card);
		border: 1px solid var(--border);
		color: var(--dim);
	}
	.days button.active {
		background: var(--accent-soft);
		border-color: var(--accent);
		color: var(--accent);
	}
	.dow {
		font-size: var(--fs-xs);
		text-transform: capitalize;
	}
	.num {
		font-size: var(--fs-base);
		font-weight: 700;
	}
	.stats {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: var(--sp-4);
		margin-bottom: var(--sp-7);
	}
	.stat {
		display: grid;
		grid-template-columns: auto 1fr;
		grid-template-rows: auto auto;
		column-gap: var(--sp-4);
		align-items: center;
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: var(--r-lg);
		padding: var(--sp-5) var(--sp-6);
	}
	.stat-ic {
		grid-row: span 2;
		width: 34px;
		height: 34px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--card2);
	}
	.stat strong {
		font-size: var(--fs-lg);
		font-weight: 700;
		line-height: 1.1;
	}
	.tone-lav {
		color: var(--lav);
	}
	.tone-accent {
		color: var(--accent);
	}
	.tone-mint {
		color: var(--mint);
	}
	.tone-danger {
		color: var(--danger);
	}
	.tone-info {
		color: var(--info);
	}
	.tone-dim {
		color: var(--dim);
	}
	.feed {
		list-style: none;
		display: flex;
		flex-direction: column;
	}
	.feed li {
		display: flex;
		gap: var(--sp-5);
		padding: var(--sp-5) 0;
		border-top: 1px solid var(--border);
	}
	.feed li:first-child {
		border-top: none;
		padding-top: 0;
	}
	.ic {
		width: 32px;
		height: 32px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--card2);
		flex-shrink: 0;
	}
	.body {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: var(--sp-4);
	}
	.head strong {
		font-size: var(--fs-md);
		font-weight: 600;
	}
	.detail {
		line-height: 1.45;
		overflow-wrap: anywhere;
	}
	.top {
		margin-top: 0;
		margin-bottom: var(--sp-6);
	}
</style>
