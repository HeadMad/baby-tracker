<script>
	/**
	 * DiaryPage — экран дневника «/diary/».
	 *
	 * Две вкладки: «Сегодня» (на кнопке — дата: Сегодня / Вчера / 8 дек.) — сводка
	 * и хронология за выбранный день; «За неделю» — диаграммы по всем установленным
	 * модулям. Вкладки — два взгляда на одни и те же данные, поэтому переключатель
	 * стоит над ними, а не разносит их по экранам.
	 *
	 * Чипы с цифрами работают фильтром: на «Сегодня» — по коллекциям ленты, на
	 * «За неделю» — по модулям графиков. Можно выбрать несколько, пусто — всё.
	 *
	 * Подсчёт диаграмм живёт в js/Stats, текст отчёта — в js/Report: экран только
	 * отображает, чтобы цифры не разошлись с лентой.
	 */
	import { base } from '$app/paths';
	import { plural } from '$lib/js/Format/index.js';
	import { page } from '$app/state';
	import { replaceState } from '$app/navigation';
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiCheck from '$lib/svelte/ui/UiCheck/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiSegmented from '$lib/svelte/ui/UiSegmented/index.js';
	import UiBars from '$lib/svelte/ui/UiBars/index.js';
	import UiSheet from '$lib/svelte/ui/UiSheet/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import DiaryRow from '$lib/svelte/features/DiaryRow/index.js';
	import AppHeader from '$lib/svelte/features/AppHeader/index.js';
	import { trackerState, toastState, clockState } from '$lib/svelte/state/index.js';
	import { collectDayEvents, collectRangeEvents, daySummary, rangeWindow } from '$lib/js/Diary/diary.js';
	import { buildDoctorReport } from '$lib/js/Report/report.js';
	import { reportCharts } from '$lib/js/Stats/index.js';
	import { fmtDateHuman, lastDays, todayStr } from '$lib/js/Date/index.js';
	import { fmtDur } from '$lib/js/Format/index.js';

	/* Состояние фильтров живёт в адресной строке: ссылку из карточки модуля можно
	   открыть, переслать и обновить страницу — фильтр не сбросится. */
	const initial = page.url.searchParams;
	const isDay = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

	let day = $state(isDay(initial.get('day')) ? initial.get('day') : todayStr());
	const days = lastDays(7);

	/** 'today' — лента и сводка дня, 'week' — диаграммы за 7 дней */
	let tab = $state(initial.get('tab') === 'week' ? 'week' : 'today');

	const shortDate = (s) =>
		new Date(s + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });

	/** Название первой вкладки повторяет выбранный день: Сегодня / Вчера / 8 дек. */
	const todayLabel = $derived(
		day === todayStr() ? 'Сегодня' : day === days[days.length - 2] ? 'Вчера' : shortDate(day)
	);
	const tabs = $derived([
		{ value: 'today', label: todayLabel, icon: 'book' },
		{ value: 'week', label: 'За неделю', icon: 'chart' }
	]);

	// clockState.now нужен как зависимость: сводка «на сегодня» должна обновляться
	/* Фильтр по времени приходит только адресной строкой — ссылкой из карточки «Сон»:
	   ?from=2025-12-14T10:00&to=2025-12-14T11:30&c=sleep. Своего состояния у него нет намеренно:
	   окно либо есть в адресе, либо страница живёт днём, как раньше */
	const rangeFrom = initial.get('from');
	const rangeTo = initial.get('to');
	const isRange = rangeFrom !== null || rangeTo !== null;

	/** Границы окна: оба конца — как есть; только начало — до сейчас; только конец — с первой записи в базе */
	const range = $derived.by(() => {
		void clockState.now;
		return rangeWindow(trackerState.db, rangeFrom, rangeTo);
	});

	const events = $derived.by(() => {
		void clockState.now;
		const w = range;
		return w
			? collectRangeEvents(trackerState.db, w.from, w.to)
			: collectDayEvents(trackerState.db, day);
	});

	/** Заголовок окна: «10:00 – сейчас», а если промежуток перешёл через полночь — с датами */
	const rangeLabel = $derived.by(() => {
		const w = range;
		if (!w) return '';
		const a = new Date(w.from);
		const b = new Date(w.to);
		const t = (d) => d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
		const d = (x) => x.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
		/* Конца в query нет — окно упирается в «сейчас» и так и подписано */
		const open = !rangeTo;
		if (a.toDateString() === b.toDateString()) return `${t(a)} – ${open ? 'сейчас' : t(b)}`;
		return `${d(a)} ${t(a)} – ${open ? 'сейчас' : `${d(b)} ${t(b)}`}`;
	});

	/* Окно по времени — это всегда лента: вкладка «За неделю» про семь дней, а не про промежуток */
	$effect(() => {
		if (range && tab !== 'today') tab = 'today';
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

	/* ═══ Фильтры ═══ */

	/** Коллекции, которых нет в четвёрке основных счётчиков */
	/* Набор чипов для окна по времени: сводки за день здесь нет, поэтому счётчики считаем по самим
	   событиям. Ключи те же, что у дня, — фильтр `c=sleep` из ссылки продолжает работать */
	const RANGE_META = {
		sleep: { label: 'Сон', icon: 'moon', tone: 'lav' },
		feedings: { label: 'Кормления', icon: 'breast', tone: 'accent' },
		diapers: { label: 'Подгузники', icon: 'diaper', tone: 'mint' },
		symptoms: { label: 'Симптомы', icon: 'warn', tone: 'danger' }
	};

	const EXTRA_META = {
		baths: { label: 'Купание', icon: 'bath', tone: 'info' },
		meals: { label: 'Питание', icon: 'food', tone: 'mint' },
		medLogs: { label: 'Лекарства', icon: 'pill', tone: 'lav' },
		notes: { label: 'Заметки', icon: 'note', tone: 'dim' },
		reminders: { label: 'Напоминания', icon: 'bell', tone: 'info' }
	};

	/** Выбранные чипы. Пусто — показываем всё. Значение приходит из `?c=` */
	let picked = $state(
		(initial.get('c') || '')
			.split(',')
			.map((k) => k.trim())
			.filter(Boolean)
	);

	/** Те же карточки счётчиков, но как чипы: цифра осталась, рамка и отступы компактнее */
	const dayChips = $derived.by(() => {
		const out = [
			{ key: 'sleep', label: 'Сон', icon: 'moon', tone: 'lav', value: fmtDur(summary.sleepMs) },
			{ key: 'feedings', label: 'Кормления', icon: 'breast', tone: 'accent', value: String(summary.feeds) },
			{ key: 'diapers', label: 'Подгузники', icon: 'diaper', tone: 'mint', value: String(summary.diapers) },
			{ key: 'symptoms', label: 'Симптомы', icon: 'warn', tone: 'danger', value: String(summary.symptoms) }
		];
		const known = new Set(out.map((c) => c.key));
		const extra = new Map();
		for (const e of events) {
			if (known.has(e.collection)) continue;
			extra.set(e.collection, (extra.get(e.collection) || 0) + 1);
		}
		for (const [coll, n] of extra) {
			const meta = EXTRA_META[coll];
			if (meta) out.push({ key: coll, ...meta, value: String(n) });
		}
		/* Фильтр мог прийти ссылкой из карточки модуля: чип должен быть виден,
		   даже если записей за день нет — иначе выбор нечем снять */
		for (const key of picked) {
			if (out.some((c) => c.key === key)) continue;
			const meta = EXTRA_META[key];
			if (meta) out.push({ key, ...meta, value: '0' });
		}
		return out;
	});

	/** На «За неделю» чип — это модуль с графиком */
	const weekChips = $derived(
		charts.map((c) => ({ key: c.key, label: c.title, icon: c.icon, tone: c.tone, value: '' }))
	);

	/** Чипы окна: цифра — сколько событий каждого вида попало в промежуток */
	const rangeChips = $derived.by(() => {
		const counts = new Map();
		for (const e of events) counts.set(e.collection, (counts.get(e.collection) || 0) + 1);

		const out = [];
		for (const [key, n] of counts) {
			const meta = RANGE_META[key] || EXTRA_META[key];
			if (meta) out.push({ key, ...meta, value: String(n) });
		}

		/* Фильтр мог прийти ссылкой, даже если записей в окне нет — иначе выбор нечем снять */
		for (const key of picked) {
			if (out.some((c) => c.key === key)) continue;
			const meta = RANGE_META[key] || EXTRA_META[key];
			if (meta) out.push({ key, ...meta, value: '0' });
		}
		return out;
	});

	const chips = $derived(range ? rangeChips : tab === 'today' ? dayChips : weekChips);

	function togglePick(key) {
		picked = picked.includes(key) ? picked.filter((k) => k !== key) : [...picked, key];
	}

	/* У вкладок разные наборы ключей — при переключении выбор, которого нет
	   на текущей вкладке, снимаем. Ссылка из карточки (?c=medLogs) не страдает:
	   её ключ сам добавляется в чипы выше, поэтому проходит проверку. */
	$effect(() => {
		const allowed = new Set(chips.map((c) => c.key));
		const next = picked.filter((k) => allowed.has(k));
		if (next.length !== picked.length) picked = next;
	});

	/* Состояние → адресная строка. replaceState, а не goto: навигации нет,
	   история не засоряется, компонент не перемонтируется. */
	$effect(() => {
		const params = new URLSearchParams();
		if (tab !== 'today') params.set('tab', tab);
		if (!isRange && day !== todayStr()) params.set('day', day);
		if (picked.length) params.set('c', picked.join(','));
		/* Окно живёт в адресе, а не в состоянии: без этого эффект стёр бы его при первом же фильтре */
		if (rangeFrom) params.set('from', rangeFrom);
		if (rangeTo) params.set('to', rangeTo);
		const search = params.toString();
		if (page.url.search.replace(/^\?/, '') === search) return;
		replaceState(`${base}/diary/${search ? `?${search}` : ''}`, {});
	});

	const shownEvents = $derived(
		picked.length ? events.filter((e) => picked.includes(e.collection)) : events
	);
	const shownCharts = $derived(picked.length ? charts.filter((c) => picked.includes(c.key)) : charts);

	/* Полоса дат прокручивается по горизонтали. Активный день держим в кадре и по
	   возможности по центру: на узком экране выбранная дата иначе уезжала за край.
	   Первый показ — без анимации, чтобы страница не «прыгала» при загрузке. */
	let daysEl = $state(null);
	let daysScrolled = false;

	$effect(() => {
		void day;
		void tab;
		const box = daysEl;
		if (!box || tab !== 'today') return;

		const smooth =
			daysScrolled && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		daysScrolled = true;

		requestAnimationFrame(() => {
			if (box.scrollWidth <= box.clientWidth) return; // прокручивать нечего
			const item = box.querySelector('[aria-selected="true"]');
			if (!item) return;

			/* Центрируем по разнице прямоугольников: offsetLeft считался бы от другого
			   родителя, а тут не важно, кто offsetParent */
			const b = box.getBoundingClientRect();
			const t = item.getBoundingClientRect();
			const delta = t.left - b.left - (box.clientWidth - t.width) / 2;
			box.scrollTo({
				left: box.scrollLeft + delta,
				behavior: smooth ? 'smooth' : 'auto'
			});
		});
	});

	/* Подпись над чипами — только про фильтр, чтобы не смешиваться с режимом выделения
	   записей. Считаем выбранные теги (чипы — это типы событий), а не строки после фильтра. */
	const filterLabel = $derived(
		picked.length ? `Выбрано событий ${picked.length}` : 'Фильтр событий'
	);

	/* Высота шапки карточки ленты нужна панели выделения: она липнет не к нулю,
	   а под шапкой. Меряем ResizeObserver'ом — заголовок может перенестись на узком экране */
	let feedCardEl = $state(null);
	let headH = $state(0);

	$effect(() => {
		if (!selectMode) return;
		const el = feedCardEl?.querySelector('.card-head');
		if (!el) return;
		const measure = () => (headH = el.offsetHeight);
		measure();
		const ro = new ResizeObserver(measure);
		ro.observe(el);
		return () => ro.disconnect();
	});

	/* ═══ Режим выделения записей ═══ */

	/* Выделяются только видимые строки: если включён фильтр — набор ограничен им */
	let selectMode = $state(false);
	let selected = $state([]);

	const visibleIds = $derived(shownEvents.map((e) => e.id));
	const allSelected = $derived(visibleIds.length > 0 && visibleIds.every((id) => selected.includes(id)));
	/* Чекбокс «выбрать все» в третьем состоянии: часть видимых строк уже отмечена */
	const someSelected = $derived(!allSelected && visibleIds.some((id) => selected.includes(id)));

	function enterSelect(id) {
		selectMode = true;
		selected = [id];
	}

	function toggleSelect(id) {
		selected = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
	}

	function toggleAll() {
		selected = allSelected ? [] : [...visibleIds];
	}

	function exitSelect() {
		selectMode = false;
		selected = [];
	}

	/* Снятие фильтра: чипы нужно «погасить», выделение записей не трогаем */
	function clearPicked() {
		picked = [];
	}

	/** Применить действие к выделенным: только к видимым строкам, у которых есть запись в базе */
	function eachSelected(fn) {
		let n = 0;
		for (const e of shownEvents) {
			if (!selected.includes(e.id)) continue;
			if (!trackerState.findRecord(e.collection, e.id)) continue;
			fn(e);
			n++;
		}
		return n;
	}

	/* Что вообще есть в выделении: от этого зависят кнопки в панели — у скрытых
	   появляется «Вернуть в отчёт», у видимых «Скрыть из отчёта» */
	const selectedRecords = $derived(
		shownEvents
			.filter((e) => selected.includes(e.id))
			.map((e) => trackerState.findRecord(e.collection, e.id))
			.filter(Boolean)
	);
	const hasVisible = $derived(selectedRecords.some((r) => !r.noReport));
	const hasHidden = $derived(selectedRecords.some((r) => r.noReport));

	/* Удаление и скрытие проходят через шторку подтверждения */
	let confirmKind = $state(null);
	let confirmOpen = $state(false);

	const confirmTitle = $derived(
		confirmKind === 'delete'
			? 'Удалить выделенные записи?'
			: confirmKind === 'restore'
				? 'Вернуть записи в отчёт?'
				: 'Не включать в отчёт?'
	);
	const confirmText = $derived(
		confirmKind === 'delete'
			? `Будет удалено записей: ${selectedRecords.length}. Действие необратимо.`
			: confirmKind === 'restore'
				? `Вернётся в отчёт педиатру записей: ${selectedRecords.length}.`
				: `Останется в дневнике, но не попадёт в отчёт педиатру записей: ${selectedRecords.length}.`
	);

	function ask(kind) {
		if (!selectedRecords.length) return;
		confirmKind = kind;
		confirmOpen = true;
	}

	/* Скрытие и возврат выделение не сбрасывают: после смены состояния в панели
	   сразу появляется обратное действие */
	function setReportFlag(hide) {
		const n = eachSelected((e) =>
			trackerState.updateRecord(e.collection, e.id, { noReport: hide })
		);
		toastState.push(
			hide ? `Скрыто из отчёта: ${n}` : `Возвращено в отчёт: ${n}`,
			hide ? 'info' : 'ok'
		);
	}

	function runConfirm() {
		const kind = confirmKind;
		confirmOpen = false;
		confirmKind = null;
		if (!kind) return;

		if (kind === 'delete') {
			const n = eachSelected((e) => trackerState.removeRecord(e.collection, e.id));
			exitSelect();
			toastState.push(`Удалено записей: ${n}`, 'ok');
			return;
		}
		setReportFlag(kind === 'hide');
	}

	/* Фильтр сменился — из выделения убираем строки, которых больше не видно */
	$effect(() => {
		const ids = new Set(visibleIds);
		const next = selected.filter((id) => ids.has(id));
		if (next.length !== selected.length) selected = next;
	});

	/* Другой день — другой набор строк: выделение сбрасываем */
	$effect(() => {
		void tab;
		void day;
		selectMode = false;
		selected = [];
	});

	/* Esc выходит из режима выделения */
	$effect(() => {
		if (!selectMode) return;
		const onKey = (e) => {
			if (e.key === 'Escape') exitSelect();
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	});

	/* ═══ Отчёт для педиатра — кнопка в шапке экрана ═══ */

	let reportOpen = $state(false);

	/* Кнопка отчёта — обычное действие страницы в шапке: та же круглая кнопка, что и колокольчик */
	const reportAction = {
		icon: 'chart',
		label: 'Отчёт для педиатра',
		onclick: () => (reportOpen = true)
	};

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

<AppHeader title="Дневник" subtitle={child?.name || 'Малыш'} action={reportAction} />

<div class="page-enter">
	{#if !isRange}
		<div class="tabs">
			<UiSegmented bind:value={tab} options={tabs} ariaLabel="Вкладка дневника" />
		</div>
	{/if}

	<!-- Даты выше чипов: сначала выбираем день, потом сужаем ленту фильтрами -->
	{#if tab === 'today' && !isRange}
		<div class="days" role="tablist" aria-label="Выбор дня" bind:this={daysEl}>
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
	{/if}

	<!-- Строка над чипами, мелким шрифтом: слева состояние фильтра, справа его снятие.
	   Выделение записей живёт отдельно — своей панелью внутри карточки ленты -->
	{#if chips.length && (isRange || tab === 'week' || showSummary)}
		<div class="feed-head">
			<div class="fh-left">
				<span class="fh-label">{filterLabel}</span>
			</div>

			{#if picked.length}
				<div class="sel-actions">
					<button
						type="button"
						class="sel-link"
						onclick={clearPicked}
						title="Снять фильтр по событиям"
						aria-label="Отменить фильтр"
					>
						<UiIcon name="x" size={13} />Отменить
					</button>
				</div>
			{/if}
		</div>
	{/if}

	{#if chips.length && (tab === 'week' || showSummary)}
		<div class="chips" role="group" aria-label="Фильтр по событиям">
			{#each chips as c (c.key)}
				<button
					type="button"
					class="fchip tone-{c.tone}"
					class:on={picked.includes(c.key)}
					aria-pressed={picked.includes(c.key)}
					onclick={() => togglePick(c.key)}
				>
					<UiIcon name={c.icon} size={15} />
					<span class="fc-label">{c.label}</span>
					{#if c.value}<b class="fc-val">{c.value}</b>{/if}
				</button>
			{/each}
		</div>
	{/if}

	{#if tab === 'today'}
		{#if showTimeline}
				<div class="feed-card" bind:this={feedCardEl} style:--head-h={headH ? headH + 'px' : null}>
					<UiCard
						title={isRange ? rangeLabel : day === todayStr() ? 'Сегодня' : fmtDateHuman(day)}
						icon="book"
						stickyHead={selectMode}
					>
					{#snippet aside()}
						<span class="muted">
							{shownEvents.length}
							{plural(shownEvents.length, 'запись', 'записи', 'записей')}
						</span>
					{/snippet}

					{#if selectMode}
						<!-- Панель выделения живёт внутри карточки ленты: это действия над списком,
							   и рядом с ним они читаются, а над чипами смешивались с фильтром -->
						<div class="sel-bar">
							<UiCheck
								checked={allSelected}
								indeterminate={someSelected}
								label="Выбрать все видимые записи"
								onChange={toggleAll}
							/>
							<span class="sel-count">Выделено {selected.length}</span>

							<div class="sel-actions">
								{#if hasHidden}
									<button
										type="button"
										class="sel-btn"
										onclick={() => ask('restore')}
										title="Вернуть выделенные записи в отчёт"
										aria-label="Вернуть в отчёт"
									>
										<UiIcon name="eye" size={15} /><span class="lbl">Вернуть</span>
									</button>
								{/if}
								{#if hasVisible}
									<button
										type="button"
										class="sel-btn"
										onclick={() => ask('hide')}
										title="Не включать выделенные записи в отчёт педиатру"
										aria-label="Скрыть из отчёта"
									>
										<UiIcon name="eyeOff" size={15} /><span class="lbl">Скрыть</span>
									</button>
								{/if}
								{#if selected.length}
									<button
										type="button"
										class="sel-btn danger"
										onclick={() => ask('delete')}
										title="Удалить выделенные записи"
										aria-label="Удалить"
									>
										<UiIcon name="trash" size={15} /><span class="lbl">Удалить</span>
									</button>
								{/if}
								<!-- Выход из режима — крестиком: слово «Сброс» уже занято фильтром над чипами -->
								<button
									type="button"
									class="sel-btn ghost"
									onclick={exitSelect}
									title="Снять выделение"
									aria-label="Снять выделение"
								>
									<UiIcon name="x" size={15} />
								</button>
							</div>
						</div>
					{/if}

					{#if shownEvents.length}
						<ul class="feed">
							{#each shownEvents as e (e.id)}
								<DiaryRow
									event={e}
									selectionMode={selectMode}
									selected={selected.includes(e.id)}
									onselect={toggleSelect}
									onenter={enterSelect}
								/>
							{/each}
						</ul>
					{:else if events.length}
						<p class="hint">По выбранному фильтру записей нет — снимите чип выше.</p>
					{:else}
						<p class="hint">{isRange ? 'За этот промежуток записей нет.' : 'За этот день записей нет.'}</p>
					{/if}
				</UiCard>
			</div>
		{/if}
	{:else}
		{#if shownCharts.length}
			<div class="charts">
				{#each shownCharts as c (c.key)}
					<UiCard title={c.title} icon={c.icon}>
						{#snippet aside()}
							<span class="muted">{c.totalLabel}</span>
						{/snippet}
						<UiBars points={c.points} unit={c.unit} tone={c.tone} ariaLabel="{c.title} за 7 дней" />
					</UiCard>
				{/each}
			</div>
		{:else if charts.length}
			<UiCard title="За неделю" icon="chart">
				<p class="hint top">По выбранному фильтру графиков нет — снимите чип выше.</p>
			</UiCard>
		{:else}
			<UiCard title="За неделю" icon="chart">
				<p class="hint top">
					Диаграммы строятся по установленным модулям. Включите нужные в настройках — здесь появятся столбики
					по дням.
				</p>
			</UiCard>
		{/if}
	{/if}
</div>

<UiSheet bind:open={confirmOpen} title={confirmTitle} description={confirmText}>
	<div class="sheet-actions">
		<UiButton variant="ghost" block onclick={() => (confirmOpen = false)}>Отменить</UiButton>
		<UiButton
			variant={confirmKind === 'delete' ? 'danger' : 'primary'}
			block
			icon={confirmKind === 'delete' ? 'trash' : confirmKind === 'restore' ? 'eye' : 'eyeOff'}
			onclick={runConfirm}
		>
			{confirmKind === 'delete' ? 'Удалить' : confirmKind === 'restore' ? 'Вернуть' : 'Скрыть'}
		</UiButton>
	</div>
</UiSheet>

<UiSheet bind:open={reportOpen} title="Отчёт для педиатра" description="За последние 3 дня">
	<pre class="report">{reportText}</pre>
	<div class="sheet-actions">
		<UiButton variant="primary" block icon={copied ? 'check' : 'copy'} onclick={copyReport}>
			{copied ? 'Скопировано' : 'Скопировать отчёт'}
		</UiButton>
	</div>
</UiSheet>

<style>
	/* контейнер ленты: сами строки рисует DiaryRow */
	/* Строка над чипами — тонкая, во всю ширину: слева состояние ленты, справа действия
	   и «Сброс». Не переносится; на узких экранах у кнопок остаются только иконки */
	/* Высота строки задана жёстко: справа то появляется ссылка, то нет, и без этого
	   строка прыгала вверх-вниз при выборе первого чипа */
	.feed-head {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		flex-wrap: nowrap;
		min-height: 32px;
		margin-bottom: var(--sp-3);
	}
	/* Панель выделения внутри карточки: та же строка, что была снаружи, но с отбивкой
	   от заголовка карточки и линией снизу — она отделяет действия от списка */
	.sel-bar {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		flex-wrap: nowrap;
		min-height: 32px;
		margin-bottom: var(--sp-4);
		padding-bottom: var(--sp-3);
		border-bottom: 1px solid var(--border);
		/* липнет под шапкой карточки: её высоту кладёт в --head-h замер из скрипта */
		position: sticky;
		top: calc(var(--head-h, 56px) + var(--safe-top));
		z-index: 5;
		background: var(--card);
	}
	.sel-count {
		font-size: var(--fs-xs);
		font-weight: 600;
		color: var(--dim);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.fh-left {
		display: inline-flex;
		align-items: center;
		gap: var(--sp-2);
		min-width: 0;
	}
	.fh-label {
		font-size: var(--fs-xs);
		font-weight: 600;
		color: var(--dim);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.sel-actions {
		display: flex;
		align-items: center;
		gap: var(--sp-2);
		margin-left: auto;
		flex-wrap: nowrap;
		flex-shrink: 0;
	}
	.sel-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--sp-2);
		min-height: 30px;
		padding: 0 var(--btn-px-xs);
		border-radius: var(--r-sm);
		border: 1px solid var(--border);
		background: var(--card2);
		color: var(--text);
		font-size: var(--fs-xs);
		font-weight: 600;
		white-space: nowrap;
		cursor: pointer;
	}
	.sel-btn.danger {
		color: var(--danger);
	}
	.sel-btn.ghost {
		background: transparent;
		color: var(--dim);
	}
	.sel-btn:disabled {
		opacity: 0.45;
		cursor: default;
	}
	/* Выход из режима и снятие фильтра — текстом, без рамки и подчёркивания:
	   это не действие над записями */
	.sel-link {
		display: inline-flex;
		align-items: center;
		gap: var(--sp-1);
		padding: 0 var(--btn-px-xs);
		min-height: 30px;
		border: none;
		background: transparent;
		color: var(--dim);
		font-size: var(--fs-xs);
		font-weight: 600;
		white-space: nowrap;
		cursor: pointer;
	}
	.sel-link:active {
		color: var(--accent);
	}
	@media (max-width: 560px) {
		.sel-btn {
			padding: 0 var(--sp-3);
			min-width: 30px;
		}
		.sel-btn .lbl {
			display: none;
		}
	}
	.feed {
		list-style: none;
		display: flex;
		flex-direction: column;
		margin: 0;
		padding: 0;
	}
	.tabs {
		margin-bottom: var(--sp-6);
	}
	/* Чипы-фильтры: компактнее прежних карточек, но с той же цифрой */
	/* Чипы — одна строка с горизонтальной прокруткой: фильтров много,
	   перенос на вторую строку съедал пол-экрана. Скроллбар скрыт, как у дат */
	.chips {
		display: flex;
		flex-wrap: nowrap;
		gap: var(--sp-3);
		margin-bottom: var(--sp-6);
		overflow-x: auto;
		padding-bottom: var(--sp-2);
		scrollbar-width: none;
		-webkit-overflow-scrolling: touch;
	}
	.chips::-webkit-scrollbar {
		display: none;
	}
	.fchip {
		flex: 0 0 auto;
		display: inline-flex;
		align-items: center;
		gap: var(--sp-2);
		min-height: 34px;
		padding: 0 var(--btn-px-sm);
		border-radius: 999px;
		background: var(--card);
		border: 1px solid var(--border);
		color: var(--text);
		font-size: var(--fs-sm);
		font-weight: 600;
		cursor: pointer;
		transition:
			background var(--dur-fast) ease,
			border-color var(--dur-fast) ease,
			color var(--dur-fast) ease;
	}
	.fchip :global(svg) {
		flex-shrink: 0;
		opacity: 0.85;
	}
	.fc-label {
		white-space: nowrap;
	}
	.fchip .fc-val {
		font-size: var(--fs-sm);
		font-weight: 800;
		color: var(--dim);
	}
	.fchip:active {
		background: var(--card2);
	}
	.fchip.on {
		background: var(--accent-soft);
		border-color: var(--accent-strong);
		color: var(--accent);
	}
	.fchip.on .fc-val {
		color: var(--accent);
	}
	.charts {
		display: flex;
		flex-direction: column;
	}
	/* Текст отчёта — моноширинный блок с прокруткой: переносы значимы, ширина экрана не должна их ломать */
	.report {
		margin: 0;
		padding: var(--sp-6);
		max-height: 46vh;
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
	.sheet-actions {
		display: flex;
		gap: var(--sp-4);
		margin-top: var(--sp-6);
	}
	.sheet-actions :global(.btn) {
		flex: 1;
		min-height: var(--tap);
		height: var(--tap);
	}
	.sheet-actions :global(.btn-primary) {
		border: 1px solid transparent;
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
	.top {
		margin-top: 0;
		margin-bottom: var(--sp-6);
	}
</style>
