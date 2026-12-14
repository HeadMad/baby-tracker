<script>
	/**
	 * MedsCard — аптечка ребёнка или родителя.
	 *
	 * Новая раскладка карточки:
	 * - Шапка строки: название препарата и меню (⋮) в правой части.
	 * - Под названием (или у кнопки): дозировка и «ежедневно» (если регулярный).
	 * - Правый край (или отдельная строка): дозировка с «ежедневно» и кнопка «Принять» / «Принял»
	 *   с галочкой (`check`) и временем приёма, прижатая вправо.
	 */
	import { base } from '$app/paths';
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiMenu from '$lib/svelte/ui/UiMenu/index.js';
	import UiSheet from '$lib/svelte/ui/UiSheet/index.js';
	import { trackerState, toastState } from '$lib/svelte/state/index.js';
	import {
		addDays,
		dateToStr,
		eventDay,
		fmtDateHuman,
		fmtT,
		repeatFrom,
		todayStr,
		toIso,
		upcomingSlot
	} from '$lib/js/Date/index.js';
	import { moduleInfo } from '$lib/js/Modules/index.js';

	let { owner = 'child', title = null, cardId = '' } = $props();

	const isParent = $derived(owner === 'parent' || owner === 'mom');
	const meds = $derived(trackerState.meds(owner));
	const logs = $derived(trackerState.medLogsToday(owner));

	/* ── форма ── */
	let sheetOpen = $state(false);
	let editId = $state(null);
	let name = $state('');
	/** Нативное `datetime-local`: 'YYYY-MM-DDTHH:MM' */
	let when = $state('');
	let regular = $state(false);

	/* ── меню и подтверждения ── */
	let menuId = $state(null);
	let deleteTarget = $state(null);
	let untakeTarget = $state(null);

	/** Последняя запись приёма по препарату, без привязки к дню */
	function lastLog(medId) {
		const own = trackerState.db.medLogs.filter((l) => l.medId === medId);
		if (!own.length) return null;
		return own.sort((a, b) => new Date(b.time) - new Date(a.time))[0];
	}

	function dayLabel(iso) {
		const day = eventDay(iso);
		if (day === todayStr()) return 'сегодня';
		if (day === dateToStr(addDays(new Date(), 1))) return 'завтра';
		if (day === dateToStr(addDays(new Date(), -1))) return 'вчера';
		return fmtDateHuman(day);
	}

	/** Компактная метка для кнопки: сегодня — только часы, иначе день словом перед ними */
	const shortStamp = (iso) => (dayLabel(iso) === 'сегодня' ? fmtT(iso) : `${dayLabel(iso)} ${fmtT(iso)}`);

	/**
	 * Подпись под названием — про расписание, а не про дозировку: когда следующий приём.
	 * У серии добавляем «ежедневно», чтобы режим читался без открытия формы.
	 */
	function scheduleLine(med, next, taken) {
		const daily = med.repeat === 'daily' ? ' · ежедневно' : '';
		if (next) return `Следующий приём: ${shortStamp(next)}${daily}`;
		if (taken) return `Сегодня принято${daily}`;
		if (!med.time) return 'Время приёма не задано';
		return 'Приём не отмечен';
	}

	/** Приём отмечен именно сегодня — от этого зависит вид кнопки и её действие */
	function takenToday(medId) {
		const log = lastLog(medId);
		return !!log && dateToStr(new Date(log.time)) === todayStr();
	}

	/**
	 * Следующий приём. У серии считаем от последнего приёма (или от заданного времени),
	 * у разового показываем только пока он в будущем и не отмечен.
	 */
	function nextDose(med) {
		if (!med.time) return null;
		const last = lastLog(med.id);
		if (med.repeat === 'daily') return repeatFrom(last?.time || med.time);
		if (last) return null;
		return new Date(med.time).getTime() > Date.now() ? med.time : null;
	}

	function resetForm() {
		sheetOpen = false;
		editId = null;
		name = '';
		regular = false;
	}

	function openCreate() {
		const slot = upcomingSlot();
		editId = null;
		name = '';
		when = `${slot.date}T${slot.time}`;
		regular = false;
		sheetOpen = true;
	}

	function openEdit(med) {
		editId = med.id;
		name = med.name || '';
		when = med.time ? `${dateToStr(new Date(med.time))}T${fmtT(med.time)}` : '';
		regular = med.repeat === 'daily';
		sheetOpen = true;
	}

	function save() {
		const text = name.trim();
		if (!text) {
			toastState.push('Введите название препарата', 'warn');
			return;
		}
		/* Дозировки в модели больше нет: подпись под названием занята расписанием */
		const payload = {
			name: text,
			dose: '',
			time: when ? toIso(when.slice(0, 10), when.slice(11, 16)) : '',
			repeat: regular ? 'daily' : 'once'
		};
		if (editId) {
			trackerState.updateMed(owner, editId, payload);
			toastState.push('Препарат обновлён', 'ok');
		} else {
			const id = trackerState.addMed(owner, payload);
			toastState.pushUndo('Препарат добавлен', () => trackerState.removeMed(owner, id));
		}
		resetForm();
	}

	function take(med) {
		trackerState.takeMed(owner, med.id);
		/* Откат — тот же untakeMed, что и из меню строки: одна операция, одно поведение */
		toastState.pushUndo(`${med.name} — приём записан`, () => trackerState.untakeMed(owner, med.id));
	}

	function untake() {
		const med = untakeTarget;
		untakeTarget = null;
		if (!med) return;
		trackerState.untakeMed(owner, med.id);
		toastState.push(`Приём «${med.name}» отменён`, 'info');
	}

	function duplicate(med) {
		trackerState.duplicateMed(owner, med.id);
		toastState.push(`Копия «${med.name}» — время +1 ч, поправьте при необходимости`, 'info');
	}

	function remove() {
		const med = deleteTarget;
		deleteTarget = null;
		if (!med) return;
		trackerState.removeMed(owner, med.id);
		toastState.push(`«${med.name}» удалён`, 'info');
	}
</script>

<UiCard
	title={title ?? (isParent ? 'Лекарства' : 'Лекарства / Витамины')}
	icon="pill"
	collapsible
	{cardId}
	info={moduleInfo('meds')}
>
	{#snippet aside()}
		<a
			class="today-link muted"
			href={`${base}/diary/?c=medLogs`}
			aria-label={`Сегодня приёмов: ${logs.length}, открыть дневник`}
		>
			<!-- Счётчик живёт в шапке рядом с «+». На узком экране он уходит целиком: три
			     элемента в строку не встают, а обрезать название блока нельзя — оно и есть
			     заголовок карточки. Сжать ссылку до цифры хуже: получается тач-цель в 7px -->
			<span class="today-count">Сегодня: {logs.length}</span>
		</a>
		<!-- «Добавить» живёт в шапке рядом со счётчиком: это действие блока, а не его содержимое.
		     Кнопка круглая и без подписи — подпись «Добавить лекарство» в шапке не влезает рядом
		     с названием, а «+» рядом со счётчиком и «?» читается без пояснений -->
		<button
			class="add-btn"
			type="button"
			onclick={openCreate}
			aria-label={isParent ? 'Добавить препарат' : 'Добавить лекарство'}
			title={isParent ? 'Добавить препарат' : 'Добавить лекарство'}
		>
			<UiIcon name="plus" size={18} />
		</button>
	{/snippet}

	{#if meds.length}
		<ul class="med-list">
			{#each meds as med (med.id)}
				{@const taken = takenToday(med.id)}
				{@const last = lastLog(med.id)}
				{@const next = nextDose(med)}
				{@const moment = taken ? last?.time : next}
				<li class="med">
					<!-- Верхняя строка: название и меню (⋮) в правой части -->
					<div class="med-top">
						<span class="med-name">{med.name}</span>
					</div>

					<!-- Меню вынесено из потока: его позиция не зависит от длины названия -->
					<div class="med-menu">
						<UiMenu
							bind:open={() => menuId === med.id, (v) => (menuId = v ? med.id : null)}
							align="end"
							items={[
								{ label: 'Редактировать', icon: 'edit', onclick: () => openEdit(med) },
								{ label: 'Дублировать', icon: 'copy', onclick: () => duplicate(med) },
								{
									label: 'Удалить',
									icon: 'trash',
									danger: true,
									onclick: () => (deleteTarget = med)
								}
							]}
						>
							{#snippet trigger({ toggle })}
								<button
									class="dots"
									onclick={toggle}
									aria-label="Действия с препаратом"
									aria-haspopup="menu"
									aria-expanded={menuId === med.id}
									type="button"
								>
									<UiIcon name="moreVertical" size={18} />
								</button>
							{/snippet}
						</UiMenu>
					</div>

					<!-- Нижняя часть: расписание слева, кнопка с временем принятого — справа -->
					<div class="med-bottom">
						<span class="med-meta muted">{scheduleLine(med, next, taken)}</span>

						<button
							class="take"
							class:on={taken}
							onclick={() => (taken ? (untakeTarget = med) : take(med))}
							aria-pressed={taken}
							aria-label={taken
								? `Отменить приём «${med.name}»${moment ? ` в ${fmtT(moment)}` : ''}`
								: `Отметить приём «${med.name}»`}
							type="button"
						>
							<UiIcon name="check" size={16} />
							<span class="take-label">{taken ? 'Принял' : 'Принять'}</span>
							{#if taken && moment}
								<span class="take-time">{shortStamp(moment)}</span>
							{/if}
						</button>
					</div>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="muted">
			Список пуст — добавьте препарат, чтобы фиксировать приёмы одним нажатием.
		</p>
	{/if}

</UiCard>

<UiSheet
	bind:open={sheetOpen}
	title={editId ? 'Изменить препарат' : isParent ? 'Новый препарат' : 'Новое лекарство'}
	onclose={resetForm}
>
	<div class="form">
		<input
			class="input"
			bind:value={name}
			placeholder="Например, витамин D3"
			maxlength="80"
			aria-label="Название препарата"
		/>
		<div class="row">
			<input
				class="input when"
				type="datetime-local"
				bind:value={when}
				aria-label="Когда принимать"
			/>
			<button
				class="repeat"
				class:on={regular}
				onclick={() => (regular = !regular)}
				aria-pressed={regular}
				aria-label="Сделать регулярным"
				title="Сделать регулярным"
				type="button"
			>
				<UiIcon name="clock" size={16} />
				<span>Регулярно</span>
			</button>
		</div>

	</div>

	{#snippet footer()}
		<div class="actions">
			<UiButton variant="ghost" onclick={resetForm}>Отмена</UiButton>
			<UiButton variant="primary" onclick={save}>Сохранить</UiButton>
		</div>
	{/snippet}
</UiSheet>

<UiSheet
	bind:open={() => !!deleteTarget, (v) => !v && (deleteTarget = null)}
	title="Удалить препарат?"
	description="Вместе с ним пропадут его приёмы в дневнике"
>
	<p class="confirm-txt">{deleteTarget?.name}</p>
	{#snippet footer()}
		<div class="actions">
			<UiButton variant="ghost" onclick={() => (deleteTarget = null)}>Отмена</UiButton>
			<UiButton variant="primary" onclick={remove}>Удалить</UiButton>
		</div>
	{/snippet}
</UiSheet>

<UiSheet
	bind:open={() => !!untakeTarget, (v) => !v && (untakeTarget = null)}
	title="Отменить приём?"
	description="Запись о приёме за сегодня будет удалена"
>
	<p class="confirm-txt">{untakeTarget?.name}</p>
	{#snippet footer()}
		<div class="actions">
			<UiButton variant="ghost" onclick={() => (untakeTarget = null)}>Оставить</UiButton>
			<UiButton variant="primary" onclick={untake}>Отменить приём</UiButton>
		</div>
	{/snippet}
</UiSheet>

<style>
	/* «Сегодня: N» — ссылка в дневник с фильтром этой коллекции */
	.today-link {
		text-decoration: none;
	}
	.today-link:hover {
		color: var(--text);
	}
	/* Порог 380px, а не 360: уже на 360 «Сегодня: 0» выдавливало название блока в многоточие.
	   Дневник по-прежнему открывается из нижнего меню — потеря короче, чем обрезанный заголовок */
	@media (max-width: 380px) {
		.today-link {
			display: none;
		}
	}
	/* Круглая кнопка шапки того же размера, что «?» в UiCard: действия блока стоят в одном ряду
	   и не спорят за высоту строки */
	.add-btn {
		width: 32px;
		height: 32px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: transparent;
		border: none;
		color: var(--dim);
		cursor: pointer;
		flex-shrink: 0;
		transition: background var(--dur-fast) ease, color var(--dur-fast) ease;
	}
	.add-btn:hover {
		background: var(--card2);
		color: var(--text);
	}
	.add-btn:active {
		background: var(--card2);
	}
	.med-list {
		display: flex;
		flex-direction: column;
		gap: var(--sp-4);
		margin-bottom: var(--sp-6);
	}
	.med {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
		padding: var(--sp-5) var(--sp-6);
		border-radius: var(--r-md);
		background: var(--tile);
	}
	/* Шапка резервирует место под абсолютное меню: высота не меньше кнопки,
	   правый отступ — чтобы длинное название не заезжало под иконку */
	.med-top {
		min-width: 0;
		min-height: 28px;
		padding-right: 34px;
	}
	.med-name {
		display: block;
		font-weight: 700;
		font-size: var(--fs-md);
		line-height: 1.3;
		overflow-wrap: anywhere;
	}
	.med-bottom {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--sp-4);
		min-width: 0;
	}
	.med-meta {
		font-size: var(--fs-xs);
		min-width: 0;
	}
	/* Меню прибито к правому верхнему углу карточки: перенос названия на 1–3 строки
	   его не двигает ни по вертикали, ни по горизонтали */
	.med-menu {
		position: absolute;
		top: var(--sp-3);
		right: var(--sp-4);
		/* Без line-height: 0 — он наследовался в поповер и подписи пунктов схлопывались */
		line-height: 1.2;
	}
	.dots {
		width: 32px;
		height: 32px;
		display: grid;
		place-items: center;
		border-radius: var(--r-sm);
		color: var(--dim);
		cursor: pointer;
	}

	/* Кнопка-тумблер: неактивная — контур, активная — заливка акцентом */
	.take {
		display: inline-flex;
		align-items: center;
		gap: var(--sp-2);
		min-height: 40px;
		/* Высота 40px при тексте 12.5px — 13.75px воздуха сверху/снизу;
		   по бокам не меньше, иначе подпись липнет к рамке */
		padding: 0 var(--btn-px-md);
		border-radius: var(--r-sm);
		border: 1px solid var(--border);
		background: transparent;
		color: var(--dim);
		font-size: var(--fs-sm);
		font-weight: 700;
		white-space: nowrap;
		cursor: pointer;
		margin-left: auto;
	}
	.take.on {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent);
	}
	/* Время приёма живёт в самой кнопке: отдельная колонка */
	.take-time {
		padding-left: var(--sp-3);
		border-left: 1px solid var(--border);
		font-size: var(--fs-xs);
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		opacity: 0.8;
	}
	.take.on .take-time {
		border-left-color: color-mix(in srgb, var(--accent) 45%, transparent);
		opacity: 1;
	}

	.form {
		display: flex;
		flex-direction: column;
		gap: var(--sp-4);
	}
	/* Поле «когда» тянется, «Регулярно» стоит в той же строке справа */
	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: var(--sp-4);
		align-items: stretch;
	}
	.when {
		min-width: 0;
		padding: 0 var(--sp-5) 0 var(--sp-6);
		font-variant-numeric: tabular-nums;
	}
	.when::-webkit-calendar-picker-indicator {
		margin-left: var(--sp-3);
		padding: var(--sp-2);
		margin-right: calc(-1 * var(--sp-2));
		border-radius: var(--r-sm);
		opacity: 0.55;
		cursor: pointer;
	}
	.when::-webkit-calendar-picker-indicator:hover {
		opacity: 0.9;
	}
	.repeat {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--sp-3);
		min-height: var(--tap);
		padding: 0 var(--btn-px-lg);
		border-radius: var(--r-md);
		border: 1.5px solid var(--border);
		background: transparent;
		color: var(--dim);
		font-size: var(--fs-xs);
		white-space: nowrap;
		cursor: pointer;
	}
	.repeat.on {
		border-color: var(--mint);
		color: var(--mint);
	}
	.confirm-txt {
		font-weight: 700;
		font-size: var(--fs-md);
	}
	/* Отмена и Сохранить — на одной строке, поровну ширины */
	.actions {
		display: flex;
		gap: var(--sp-4);
	}
	.actions :global(.btn) {
		flex: 1;
	}
	@media (max-width: 380px) {
		.med {
			padding: var(--sp-4) var(--sp-5);
			gap: var(--sp-3);
		}
		.med-bottom {
			flex-wrap: wrap;
			gap: var(--sp-2);
		}
		.take {
			margin-left: 0;
			width: 100%;
			justify-content: center;
		}
		.row {
			gap: var(--sp-3);
		}
		.when {
			padding: 0 var(--sp-3);
			font-size: var(--fs-md);
		}
		.repeat {
			gap: 6px;
			/* Тесная пара «поле + кнопка»: 12px — пол, ниже которого подпись липнет к рамке */
			padding: 0 var(--btn-px-sm);
		}
	}
</style>
