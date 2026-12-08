<script>
	/**
	 * DiaryPage — экран дневника «/diary/».
	 *
	 * Две вкладки: «Лента» — сводка за выбранный день и хронология событий;
	 * «Отчёты» — диаграммы по всем установленным модулям и текст отчёта для
	 * педиатра. Вкладки — это два взгляда на одни и те же данные, поэтому
	 * переключатель стоит над ними, а не разносит их по разным экранам.
	 *
	 * Подсчёт диаграмм живёт в js/Stats, текст отчёта — в js/Report: экран
	 * только отображает, чтобы цифры не разошлись с лентой.
	 */
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiSegmented from '$lib/svelte/ui/UiSegmented/index.js';
	import UiBars from '$lib/svelte/ui/UiBars/index.js';
	import { trackerState, toastState, clockState } from '$lib/svelte/state/index.js';
	import { collectDayEvents, daySummary } from '$lib/js/Diary/diary.js';
	import { buildDoctorReport } from '$lib/js/Report/report.js';
	import { reportCharts } from '$lib/js/Stats/index.js';
	import { fmtDateHuman, lastDays, todayStr } from '$lib/js/Date/index.js';
	import { fmtDur } from '$lib/js/Format/index.js';

	let day = $state(todayStr());
	const days = lastDays(7);

	/** 'feed' — лента и сводка дня, 'reports' — диаграммы и отчёт */
	let tab = $state('feed');
	const tabs = [
		{ value: 'feed', label: 'Лента', icon: 'book' },
		{ value: 'reports', label: 'Отчёты', icon: 'chart' }
	];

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

	/** Диаграммы — по всем включённым модулям страницы, а не по одному блоку «Статистика» */
	const chartModules = $derived([...trackerState.pageModules('child'), ...trackerState.pageModules('parent')]);
	const charts = $derived.by(() => {
		void clockState.now;
		return reportCharts(trackerState.db, chartModules, 7);
	});

	/** Текст отчёта пересобирается вместе с базой: его видит врач, а не только буфер обмена */
	const reportText = $derived.by(() => {
		void clockState.now;
		return buildDoctorReport(trackerState.db, 3);
	});

	/** Галочка вместо иконки копирования на пару секунд — подтверждение, что текст в буфере */
	let copied = $state(false);
	let copyTimer = null;

	$effect(() => () => {
		if (copyTimer) clearTimeout(copyTimer);
	});

	const stats = $derived([
		{ label: 'Сон', value: fmtDur(summary.sleepMs), icon: 'moon', tone: 'lav' },
		{ label: 'Кормлений', value: String(summary.feeds), icon: 'breast', tone: 'accent' },
		{ label: 'Подгузников', value: String(summary.diapers), icon: 'diaper', tone: 'mint' },
		{ label: 'Симптомов', value: String(summary.symptoms), icon: 'warn', tone: 'danger' }
	]);

	async function copyReport() {
		try {
			await navigator.clipboard.writeText(reportText);
			toastState.push('Отчёт скопирован — вставьте в сообщение врачу', 'ok');
			copied = true;
			if (copyTimer) clearTimeout(copyTimer);
			copyTimer = setTimeout(() => (copied = false), 2000);
		} catch {
			toastState.push('Не удалось скопировать. Проверьте разрешения браузера', 'warn');
		}
	}
</script>

<div class="page-enter">
	<h2 class="page-title">Дневник</h2>
	<p class="lead muted" style="margin: -6px 4px 14px;">{child?.name || 'Малыш'}</p>

	<div class="tabs">
		<UiSegmented bind:value={tab} options={tabs} ariaLabel="Вкладка дневника" />
	</div>

	{#if tab === 'feed'}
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
	{:else}
		{#if charts.length}
			<div class="charts">
				{#each charts as c (c.key)}
					<UiCard title={c.title} icon={c.icon}>
						{#snippet aside()}
							<span class="muted">{c.totalLabel}</span>
						{/snippet}
						<UiBars points={c.points} unit={c.unit} tone={c.tone} ariaLabel="{c.title} за 7 дней" />
					</UiCard>
				{/each}
			</div>
		{:else}
			<UiCard title="Отчёты" icon="chart">
				<p class="hint top">
					Диаграммы строятся по установленным модулям. Включите нужные в настройках — здесь появятся столбики
					по дням.
				</p>
			</UiCard>
		{/if}

		<UiCard title="Отчёт для педиатра" icon="chart">
			{#snippet aside()}
				<button
					class="copy"
					class:done={copied}
					onclick={copyReport}
					aria-label={copied ? 'Отчёт скопирован' : 'Скопировать отчёт для педиатра'}
					title={copied ? 'Скопировано' : 'Скопировать отчёт для педиатра'}
					type="button"
				>
					<UiIcon name={copied ? 'check' : 'copy'} size={17} />
				</button>
			{/snippet}

			<p class="hint top">
				Данные за последние 3 дня: сон, кормления, подгузники, стул, симптомы, лекарства и реакции на новые
				продукты родителя.
			</p>
			<pre class="report">{reportText}</pre>
		</UiCard>
	{/if}
</div>

<style>
	.tabs {
		margin-bottom: var(--sp-6);
	}
	.charts {
		display: flex;
		flex-direction: column;
	}
	/* Текст отчёта — моноширинный блок с прокруткой: переносы значимы, ширина экрана не должна их ломать */
	.report {
		margin: 0;
		padding: var(--sp-6);
		max-height: 340px;
		overflow: auto;
		background: var(--bg);
		border: 1px solid var(--border);
		border-radius: var(--r-md);
		color: var(--text);
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		font-size: var(--fs-xs);
		line-height: 1.55;
		white-space: pre;
		tab-size: 2;
	}
	.copy {
		width: 32px;
		height: 32px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: transparent;
		border: none;
		color: var(--dim);
		cursor: pointer;
		transition:
			color var(--dur-fast) ease,
			background var(--dur-fast) ease;
	}
	.copy:active {
		background: var(--card2);
	}
	/* Подтверждение: на две секунды иконка становится галочкой в зелёном */
	.copy.done {
		color: var(--accent);
		background: var(--accent-soft);
	}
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
