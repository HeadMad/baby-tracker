<script>
	/**
	 * DiaryRow — строка ленты дневника с меню действий.
	 *
	 * Справа вертикальные три точки: примечание к записи (шторка с textarea, текст
	 * показывается мелким шрифтом под событием), редактирование (время и те поля,
	 * что есть у коллекции) и удаление через подтверждение.
	 *
	 * Данные не считает: событие приходит готовым из js/Diary, правки уходят в
	 * trackerState.updateRecord / removeRecord по имени коллекции.
	 *
	 * Режим выделения живёт в родителе: строка только сообщает «меня выделяют»
	 * (долгое нажатие или пункт «Выделить») и «меня выбрали», а набор выделенных
	 * и массовые действия — забота страницы, потому что там же лежит список.
	 */
	import UiCheck from '$lib/svelte/ui/UiCheck/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiMenu from '$lib/svelte/ui/UiMenu/index.js';
	import UiSheet from '$lib/svelte/ui/UiSheet/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import { MEAL } from '$lib/js/Db/index.js';
	import { trackerState, toastState } from '$lib/svelte/state/index.js';

	let {
		event,
		/** Режим выделения включён: слева от иконки показан чекбокс */
		selectionMode = false,
		/** Эта строка входит в набор выделенных */
		selected = false,
		/** Тап по строке в режиме выделения */
		onselect = null,
		/** Войти в режим выделения с этой строкой (долгое нажатие, пункт «Выделить») */
		onenter = null
	} = $props();

	/* Запись берём из стора по collection+id, а не из снимка ленты:
	   так после правки или смены заметки строка перерисовывается сразу. */
	const rec = $derived(trackerState.findRecord(event.collection, event.id));

	let menuOpen = $state(false);
	let noteOpen = $state(false);
	let noteDraft = $state('');
	let editOpen = $state(false);
	let confirmOpen = $state(false);

	/** Возможные причины симптома: раскрыты — под записью лежат сами записи из дневника */
	let causesOpen = $state(false);
	/** Контейнер спойлера: выход фокуса за его пределы спойлер закрывает */
	let causesEl = $state(null);
	/** Последнее нажатие было внутри выноски — тап по ней тоже уводит фокус на body, но это не уход */
	let tapInside = false;
	const causes = $derived(event.causes ?? []);
	let reportConfirm = $state(false);

	/** Черновик правки: только те поля, что реально есть у записи */
	let draft = $state({});

	const isBottle = $derived(rec?.mode === 'bottle');
	const isMeal = $derived(event.collection === 'meals');
	const hasEnd = $derived(rec ? 'end' in rec : false);
	const hasEndValue = $derived(hasEnd && !!rec?.end);
	const timeKey = $derived(rec && 'start' in rec ? 'start' : 'time');

	const mealOptions = Object.entries(MEAL).map(([value, meta]) => ({ value, label: meta.label }));

	/** Пункты меню. `check` рисует галочку на пункте — так видно, что запись уже исключена */
	const menuItems = $derived([
		{ label: rec?.note ? 'Примечание: изменить' : 'Примечание', icon: 'note', onclick: openNote },
		{ label: 'Редактировать', icon: 'edit', onclick: openEdit },
		/* Скрытие спрашиваем подтверждением, возврат в отчёт — сразу */
		rec?.noReport
			? { label: 'Вернуть в отчёт', icon: 'eye', check: true, onclick: restoreReport }
			: { label: 'Не включать в отчёт', icon: 'eyeOff', onclick: () => (reportConfirm = true) },
		{ label: 'Выделить', icon: 'check', onclick: () => onenter?.(event.id) },
		{ label: 'Удалить', icon: 'trash', danger: true, onclick: () => (confirmOpen = true) }
	]);

	/* ── Примечание: свёрнуто до трёх строк, раскрывается тапом ── */
	let noteEl = $state(null);
	let noteExpanded = $state(false);

	$effect(() => {
		if (!noteExpanded) return;
		const onDown = (e) => {
			if (noteEl && !noteEl.contains(e.target)) noteExpanded = false;
		};
		document.addEventListener('pointerdown', onDown);
		return () => document.removeEventListener('pointerdown', onDown);
	});

	const local = (iso) => {
		if (!iso) return '';
		const d = new Date(iso);
		if (Number.isNaN(d.getTime())) return '';
		const p = (n) => String(n).padStart(2, '0');
		return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
	};

	const toIso = (value) => {
		const d = new Date(value);
		return Number.isNaN(d.getTime()) ? null : d.toISOString();
	};

	function openNote() {
		noteDraft = rec?.note || '';
		noteOpen = true;
	}

	function saveNote() {
		if (!rec) return;
		trackerState.updateRecord(event.collection, event.id, { note: noteDraft.trim() });
		noteOpen = false;
		toastState.push(noteDraft.trim() ? 'Примечание сохранено' : 'Примечание удалено', 'ok');
	}

	function openEdit() {
		if (!rec) return;
		const next = { [timeKey]: local(rec[timeKey]) };
		if (hasEndValue) next.end = local(rec.end);
		if (isBottle) next.volume = rec.volume ?? 0;
		if (isMeal) next.mealType = rec.mealType || 'snack';
		if ('text' in rec) next.text = rec.text || '';
		if ('products' in rec) next.products = rec.products || '';
		draft = next;
		editOpen = true;
	}

	/** Окончание не может быть раньше начала: подтягиваем его за началом */
	function syncEnd() {
		if (!hasEndValue) return;
		if (!draft[timeKey] || !draft.end) return;
		if (new Date(draft.end) < new Date(draft[timeKey])) draft.end = draft[timeKey];
	}

	/* то же правило, но живьём: сдвинули начало вперёд — окончание идёт за ним */
	$effect(() => {
		if (!editOpen || !hasEndValue) return;
		const start = draft[timeKey];
		const end = draft.end;
		if (!start || !end) return;
		if (new Date(end) < new Date(start)) draft.end = start;
	});

	function saveEdit() {
		if (!rec) return;
		syncEnd();
		const patch = {};
		const startIso = toIso(draft[timeKey]);
		if (startIso) patch[timeKey] = startIso;
		if (hasEndValue) {
			const endIso = toIso(draft.end);
			/* страховка: и на сохранении не пускаем окончание раньше начала */
			if (endIso && startIso && new Date(endIso) < new Date(startIso)) patch.end = startIso;
			else if (endIso) patch.end = endIso;
		}
		if (isBottle) patch.volume = Math.max(0, Math.round(Number(draft.volume) || 0));
		if (isMeal && MEAL[draft.mealType]) patch.mealType = draft.mealType;
		if ('text' in rec) patch.text = String(draft.text ?? '').trim();
		if ('products' in rec) patch.products = String(draft.products ?? '').trim();
		trackerState.updateRecord(event.collection, event.id, patch);
		editOpen = false;
		toastState.push('Запись обновлена', 'ok');
	}

	/* ── Долгое нажатие: вход в режим выделения, как в списках на телефоне ── */
	const LONG_PRESS_MS = 450;
	let pressTimer = null;
	let longFired = false;

	function pressStart(e) {
		if (selectionMode) return;
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		/* Кнопки внутри строки (точки, примечание) живут своей жизнью */
		if (e.target.closest?.('button, a, input, label, textarea, select')) return;
		longFired = false;
		pressTimer = setTimeout(() => {
			pressTimer = null;
			longFired = true;
			onenter?.(event.id);
		}, LONG_PRESS_MS);
	}

	function pressEnd() {
		clearTimeout(pressTimer);
		pressTimer = null;
	}

	/* Отпустили палец/ушли из строки — таймер не должен дожить до срабатывания */
	$effect(() => () => pressEnd());

	function rowClick(e) {
		/* Клик сразу после долгого нажатия — это тот же жест, а не выбор строки */
		if (longFired) {
			longFired = false;
			return;
		}
		if (!selectionMode) return;
		if (e?.target?.closest?.('button, a, input, label, textarea, select')) return;
		onselect?.(event.id);
	}

	/* На телефоне долгое нажатие открывает системное меню и сбивает жест */
	function stopContext(e) {
		if (longFired || selectionMode) e.preventDefault();
	}

	/* Потеря фокуса закрывает спойлер; переход фокуса внутрь него (на строку причины) — нет */
	function causesBlur(e) {
		if (!causesOpen) return;
		if (e.relatedTarget && causesEl?.contains(e.relatedTarget)) return;
		/* Нажатие по самим записям фокус на кнопке не держит — сворачивать из-за него нельзя */
		if (tapInside) {
			tapInside = false;
			return;
		}
		causesOpen = false;
	}

	/* На телефоне тап мимо не всегда переносит фокус, поэтому закрываем ещё и по нажатию снаружи.
	   Тот же слушатель помечает нажатие внутри выноски. Живёт только пока спойлер открыт */
	$effect(() => {
		if (!causesOpen || !causesEl) return;
		const onDown = (e) => {
			if (causesEl.contains(e.target)) {
				tapInside = true;
				return;
			}
			causesOpen = false;
		};
		document.addEventListener('pointerdown', onDown, true);
		return () => document.removeEventListener('pointerdown', onDown, true);
	});

	/* Исключение записи из отчёта педиатру: флаг на самой записи */
	function hideFromReport() {
		if (!rec) return;
		trackerState.updateRecord(event.collection, event.id, { noReport: true });
		reportConfirm = false;
		toastState.push('Не попадёт в отчёт врачу', 'info');
	}

	function restoreReport() {
		if (!rec) return;
		trackerState.updateRecord(event.collection, event.id, { noReport: false });
		toastState.push('Снова попадёт в отчёт', 'ok');
	}

	function remove() {
		if (!rec) return;
		trackerState.removeRecord(event.collection, event.id);
		confirmOpen = false;
		toastState.push('Запись удалена', 'ok');
	}
</script>

<li
	class:sel={selectionMode}
	class:selected={selectionMode && selected}
	class:excluded={rec?.noReport}
	role={selectionMode ? 'option' : undefined}
	aria-selected={selectionMode ? selected : undefined}
	onpointerdown={event.readonly ? null : pressStart}
	onpointerup={event.readonly ? null : pressEnd}
	onpointercancel={event.readonly ? null : pressEnd}
	onpointerleave={event.readonly ? null : pressEnd}
	onclick={event.readonly ? null : rowClick}
	oncontextmenu={stopContext}
>
	{#if selectionMode && !event.readonly}
		<UiCheck
			checked={selected}
			label="Выбрать запись"
			onChange={() => onselect?.(event.id)}
		/>
	{/if}

	<span class="ic tone-{event.tone}"><UiIcon name={event.icon} size={16} /></span>

	<div class="body">
		<div class="head">
			<strong>{event.title}</strong>
			<span class="right">
				{#if rec?.noReport}
					<span class="off" title="Не включается в отчёт педиатру">
						<UiIcon name="eyeOff" size={14} />
					</span>
				{/if}
				<span class="muted mono">{event.time}</span>
			</span>
		</div>
		{#if event.detail}<span class="detail muted">{event.detail}</span>{/if}
		{#if causes.length}
			<!-- Вместо перечисления причин строкой — ссылка: раскрывает под симптомом сами записи -->
			<div class="causes" bind:this={causesEl} onfocusout={causesBlur}>
				<button
					class="causes-toggle"
					class:open={causesOpen}
					type="button"
					onclick={() => (causesOpen = !causesOpen)}
					aria-expanded={causesOpen}
					title={causesOpen ? 'Свернуть причины' : 'Показать записи за 2–12 ч до симптома'}
				>
					<UiIcon name="chevronDown" size={13} />
					Возможные причины <span class="cnt">{causes.length}</span>
				</button>
				{#if causesOpen}
					<div class="causes-list">
						{#each causes as c (c.collection + c.id)}
							<div class="cause">
								<span class="cic tone-{c.tone}"><UiIcon name={c.icon} size={13} /></span>
								<span class="cbody">
									<strong>{c.title}</strong>
									{#if c.detail}<span class="muted">{c.detail}</span>{/if}
								</span>
								<span class="ctime muted mono">{c.time}</span>
							</div>
						{/each}
					</div>
				{/if}
			</div>
		{/if}
		{#if event.guess}<span class="guess">↳ {event.guess}</span>{/if}
		{#if rec?.note}
			<button
				class="note"
				class:open={noteExpanded}
				bind:this={noteEl}
				onclick={() => (noteExpanded = !noteExpanded)}
				aria-expanded={noteExpanded}
				title={noteExpanded ? 'Свернуть примечание' : 'Показать полностью'}
			>{rec.note}</button>
		{/if}
	</div>

	{#if rec && !event.readonly}
		<UiMenu bind:open={menuOpen} items={menuItems} align="end">
			{#snippet trigger({ toggle })}
				<button class="dots" onclick={toggle} aria-label="Действия с записью" aria-haspopup="menu" aria-expanded={menuOpen}>
					<UiIcon name="moreVertical" size={18} />
				</button>
			{/snippet}
		</UiMenu>
	{/if}
</li>

<UiSheet bind:open={noteOpen} title="Примечание к записи" description={event.title}>
	<textarea
		class="input sheet-note"
		bind:value={noteDraft}
		rows="4"
		maxlength="1000"
		placeholder="Что заметили: реакция, самочувствие, детали…"
	></textarea>
	<div class="sheet-actions">
		<UiButton variant="ghost" block onclick={() => (noteOpen = false)}>Отменить</UiButton>
		<UiButton variant="primary" block icon="check" onclick={saveNote} disabled={noteDraft === (rec?.note || '')}>
			Сохранить
		</UiButton>
	</div>
</UiSheet>

<UiSheet bind:open={editOpen} title="Редактировать запись" description={event.title}>
	<div class="form">
		{#if isMeal}
			<!-- приём пищи мамы: название и время в одну строку -->
			<div class="grid">
				<label class="fld">
					<span class="lbl">Приём пищи</span>
					<select class="input" bind:value={draft.mealType}>
						{#each mealOptions as o (o.value)}
							<option value={o.value}>{o.label}</option>
						{/each}
					</select>
				</label>
				<label class="fld">
					<span class="lbl">Время</span>
					<input class="input" type="datetime-local" bind:value={draft[timeKey]} />
				</label>
			</div>
		{:else}
			<!-- начало и окончание — рядом; если окончания нет, поле занимает всю ширину -->
			<div class="grid" class:one={!hasEndValue}>
				<label class="fld">
					<span class="lbl">{timeKey === 'start' ? 'Начало' : 'Время'}</span>
					<input class="input" type="datetime-local" bind:value={draft[timeKey]} oninput={syncEnd} />
				</label>
				{#if hasEndValue}
					<label class="fld">
						<span class="lbl">Окончание</span>
						<input class="input" type="datetime-local" bind:value={draft.end} />
					</label>
				{/if}
			</div>
		{/if}

		{#if isBottle}
			<label class="fld">
				<span class="lbl">Объём, мл</span>
				<input class="input" type="number" min="0" max="500" step="10" bind:value={draft.volume} />
			</label>
		{/if}

		{#if 'text' in (rec || {})}
			<label class="fld">
				<span class="lbl">Текст</span>
				<textarea class="input" rows="3" maxlength="2000" bind:value={draft.text}></textarea>
			</label>
		{/if}

		{#if 'products' in (rec || {})}
			<label class="fld">
				<span class="lbl">Продукты</span>
				<input class="input" type="text" maxlength="200" bind:value={draft.products} />
			</label>
		{/if}
	</div>

	<div class="sheet-actions">
		<UiButton variant="ghost" block onclick={() => (editOpen = false)}>Отменить</UiButton>
		<UiButton variant="primary" block icon="check" onclick={saveEdit}>Сохранить</UiButton>
	</div>
</UiSheet>

<UiSheet
	bind:open={reportConfirm}
	title="Не включать в отчёт?"
	description="Запись останется в дневнике, но не попадёт в отчёт педиатру"
>
	<p class="confirm-txt">
		{event.title}{event.detail ? ` — ${event.detail}` : ''} · {event.time}
	</p>
	<div class="sheet-actions">
		<UiButton variant="ghost" block onclick={() => (reportConfirm = false)}>Отменить</UiButton>
		<UiButton variant="primary" block icon="eyeOff" onclick={hideFromReport}>Скрыть</UiButton>
	</div>
</UiSheet>

<UiSheet bind:open={confirmOpen} title="Удалить запись?" description="Действие необратимо">
	<p class="confirm-txt">
		{event.title}{event.detail ? ` — ${event.detail}` : ''} · {event.time}
	</p>
	<div class="sheet-actions">
		<UiButton variant="ghost" block onclick={() => (confirmOpen = false)}>Отменить</UiButton>
		<UiButton variant="danger" block icon="trash" onclick={remove}>Удалить</UiButton>
	</div>
</UiSheet>

<style>
	li {
		display: flex;
		gap: var(--sp-5);
		padding: var(--sp-5) 0;
		border-top: 1px solid var(--border);
	}
	/* У первой записи гасим только линию: отступ сверху остаётся таким же, как у соседних.
	   Раньше здесь стоял padding-top: 0 — он был рассчитан на то, что список идёт сразу
	   под шапкой карточки, а с панелью выделения над списком верх обрезался */
	li:first-child {
		border-top: none;
	}
	/* В режиме выделения чекбокс стоит первым — он же задаёт левый край колонки,
	   по которому выравнивается «выбрать все» в панели над списком */
	li.sel {
		align-items: flex-start;
		cursor: pointer;
		/* Долгое нажатие не должно тянуть системное выделение текста */
		user-select: none;
		-webkit-user-select: none;
		touch-action: manipulation;
	}
	li.sel :global(.check) {
		margin-top: 7px;
	}
	li.selected {
		background: var(--accent-soft);
		box-shadow: -10px 0 0 var(--accent-soft), 10px 0 0 var(--accent-soft);
		border-radius: var(--r-sm);
	}
	/* Исключённая из отчёта запись остаётся в ленте, но чуть приглушена:
	   тускнеют заголовок и кружок, детали остаются читаемыми */
	li.excluded .ic {
		opacity: 0.55;
		filter: grayscale(0.5);
	}
	li.excluded .head strong {
		color: var(--dim);
	}
	li.excluded .detail,
	li.excluded .note {
		opacity: 0.72;
	}
	.right {
		display: inline-flex;
		align-items: center;
		gap: var(--sp-2);
		flex-shrink: 0;
	}
	.off {
		display: inline-flex;
		color: var(--dim);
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
	.guess {
		display: block;
		margin-top: 2px;
		font-size: var(--fs-xs);
		font-weight: 600;
		color: var(--warn, var(--lav));
	}

	.detail {
		line-height: 1.45;
		overflow-wrap: anywhere;
	}

	/* Ссылка на причины: тот же вес, что у деталей, но цветом действия */
	.causes {
		align-self: flex-start;
		max-width: 100%;
	}
	.causes-toggle {
		display: inline-flex;
		align-items: center;
		gap: var(--sp-2);
		padding: 0;
		border: none;
		background: none;
		font-family: inherit;
		font-size: var(--fs-sm);
		font-weight: 600;
		color: var(--accent);
		cursor: pointer;
	}
	.causes-toggle :global(svg) {
		transition: transform 0.15s var(--ease);
	}
	.causes-toggle.open :global(svg) {
		transform: rotate(180deg);
	}
	.cnt {
		padding: 0 var(--sp-2);
		border-radius: var(--r-pill);
		background: var(--accent-soft);
		font-size: var(--fs-xs);
		color: var(--accent);
	}
	/* Записи-причины: слева черта, чтобы спойлер читался как выноска под симптомом */
	.causes-list {
		margin-top: var(--sp-3);
		padding-left: var(--sp-4);
		border-left: 2px solid var(--border);
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
	}
	.cause {
		display: flex;
		align-items: baseline;
		gap: var(--sp-3);
		font-size: var(--fs-sm);
	}
	.cic {
		display: inline-flex;
		flex-shrink: 0;
	}
	.cbody {
		display: flex;
		flex-wrap: wrap;
		gap: var(--sp-2);
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.cbody strong {
		font-weight: 600;
		color: var(--text);
	}
	.ctime {
		margin-left: auto;
		flex-shrink: 0;
		font-size: var(--fs-xs);
	}
	/* примечание — мельче описания: это сноска к записи, а не её данные.
	   В покое три строки, тап раскрывает полностью, тап мимо — снова три строки */
	.note {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		overflow: hidden;
		width: 100%;
		margin: 2px 0 0;
		padding: 0 0 0 var(--sp-3);
		background: none;
		border: none;
		border-left: 2px solid var(--border);
		text-align: left;
		cursor: pointer;
		font-size: var(--fs-xs);
		line-height: 1.4;
		color: var(--dim);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.note.open {
		display: block;
		-webkit-line-clamp: unset;
		line-clamp: unset;
	}
	.dots {
		width: 32px;
		height: 32px;
		flex-shrink: 0;
		border-radius: var(--r-sm);
		display: grid;
		place-items: center;
		background: transparent;
		border: none;
		color: var(--dim);
		cursor: pointer;
	}
	.dots:active {
		background: var(--card2);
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

	/* ── форма правки ── */
	/* поля идут друг под другом, разделяем только вертикальным отступом */
	.form {
		display: flex;
		flex-direction: column;
		gap: var(--sp-5);
	}
	.grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--sp-4);
	}
	.grid.one {
		grid-template-columns: 1fr;
	}
	.fld {
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
		min-width: 0;
	}
	/* лейбл стоит над левым краем инпута, а не по центру */
	.lbl {
		font-size: var(--fs-sm);
		font-weight: 600;
		color: var(--dim);
		padding-left: 2px;
	}
	.sheet-note {
		width: 100%;
		resize: vertical;
		line-height: 1.45;
	}
	/* Сохранить и Отменить — одного роста и по общим правилам .btn;
	   прозрачная рамка у primary выравнивает их по толщине с ghost */
	.sheet-actions {
		display: flex;
		gap: var(--sp-4);
		margin-top: var(--sp-6);
	}
	.sheet-actions :global(.btn) {
		flex: 1;
		min-height: var(--tap);
		height: var(--tap);
		padding: 0 var(--btn-px-md);
	}
	.sheet-actions :global(.btn-primary) {
		border: 1px solid transparent;
	}
	.confirm-txt {
		margin: 0;
		font-size: var(--fs-md);
		line-height: 1.45;
		overflow-wrap: anywhere;
	}
</style>
