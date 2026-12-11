<script>
	/**
	 * MedsCard — аптечка ребёнка или родителя.
	 *
	 * Список — это не справочник препаратов, а режимы приёма: у каждой строки своё время
	 * и свой признак «Регулярно». Поэтому в меню есть «Дублировать» — второй приём того же
	 * препарата в другой час. Кнопка приёма работает тумблером: неактивная «Принять»
	 * записывает приём текущим временем, активная «Принял» по нажатию отменяет запись,
	 * но только после подтверждения в шторке — случайный тап не должен стирать факт приёма.
	 *
	 * В строке списка видно последнее принятое и следующий приём: у разового он исчезает,
	 * как только приём отмечен, у регулярного всегда пересчитывается на сутки вперёд.
	 */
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

	let { owner = 'child', title = null, cardId = '' } = $props();

	const isParent = $derived(owner === 'parent' || owner === 'mom');
	const meds = $derived(trackerState.meds(owner));
	const logs = $derived(trackerState.medLogsToday(owner));

	/* ── форма ── */
	let sheetOpen = $state(false);
	let editId = $state(null);
	let name = $state('');
	let dose = $state('');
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
		dose = '';
		regular = false;
	}

	function openCreate() {
		const slot = upcomingSlot();
		editId = null;
		name = '';
		dose = '';
		when = `${slot.date}T${slot.time}`;
		regular = false;
		sheetOpen = true;
	}

	function openEdit(med) {
		editId = med.id;
		name = med.name || '';
		dose = med.dose || '';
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
		const payload = {
			name: text,
			dose: dose.trim(),
			/* Пустое поле разрешаем: у старых записей времени нет и это не ошибка */
			time: when ? toIso(when.slice(0, 10), when.slice(11, 16)) : '',
			repeat: regular ? 'daily' : 'once'
		};
		if (editId) {
			trackerState.updateMed(owner, editId, payload);
			toastState.push('Препарат обновлён', 'ok');
		} else {
			trackerState.addMed(owner, payload);
			toastState.push('Препарат добавлен', 'ok');
		}
		resetForm();
	}

	function take(med) {
		trackerState.takeMed(owner, med.id);
		toastState.push(`${med.name} — приём записан`, 'ok');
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
>
	{#snippet aside()}
		<span class="muted">Сегодня: {logs.length}</span>
	{/snippet}

	{#if meds.length}
		<ul class="med-list">
			{#each meds as med (med.id)}
				{@const taken = takenToday(med.id)}
				{@const last = lastLog(med.id)}
				{@const next = nextDose(med)}
				{@const moment = taken ? last?.time : next}
				<li class="med">
					<!-- Дозировка и режим идут сразу за названием одной линией: строка должна читаться взглядом -->
					<div class="med-info">
						<span class="med-name">{med.name}</span>
						{#if med.dose || med.repeat === 'daily'}
							<span class="med-meta muted">
								{[med.dose, med.repeat === 'daily' ? 'ежедневно' : ''].filter(Boolean).join(' · ')}
							</span>
						{/if}
					</div>

					<div class="med-actions">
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
							<UiIcon name={taken ? 'check' : 'plus'} size={16} />
							<span class="take-label">{taken ? 'Принял' : 'Принять'}</span>
							{#if moment}
								<span class="take-time">{shortStamp(moment)}</span>
							{/if}
						</button>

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
				</li>
			{/each}
		</ul>
	{:else}
		<p class="muted">
			Список пуст — добавьте препарат, чтобы фиксировать приёмы одним нажатием.
		</p>
	{/if}

	<UiButton variant="ghost" icon="plus" block small onclick={openCreate}>
		{isParent ? 'Добавить препарат' : 'Добавить лекарство'}
	</UiButton>

	<p class="hint">
		Приёмов в день может быть несколько — «Дублировать» в меню строки создаёт второй приём
		того же препарата, время правится там же.
	</p>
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
		<input
			class="input"
			bind:value={dose}
			placeholder="Дозировка: 1 капля / 200 мг"
			maxlength="80"
			aria-label="Дозировка"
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

		{#if regular}
			<p class="hint muted">
				Каждый день, начиная с {when ? fmtDateHuman(when.slice(0, 10)) : 'выбранного дня'}
			</p>
		{/if}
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
	/* Одна линия: название жирным, дозировка и режим — приглушённо сразу за ним */
	.med-info {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 0 var(--sp-3);
		min-width: 0;
	}
	.med-name {
		font-weight: 700;
		font-size: var(--fs-md);
	}
	.med-meta {
		font-size: var(--fs-xs);
	}
	.med-actions {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		flex-shrink: 0;
	}

	/* Кнопка-тумблер: неактивная — контур, активная — заливка акцентом */
	.take {
		display: inline-flex;
		align-items: center;
		gap: var(--sp-2);
		min-height: 40px;
		padding: 0 var(--sp-4) 0 var(--sp-5);
		border-radius: var(--r-sm);
		border: 1px solid var(--border);
		background: transparent;
		color: var(--dim);
		font-size: var(--fs-sm);
		font-weight: 700;
		white-space: nowrap;
		cursor: pointer;
	}
	/* Время приёма живёт в самой кнопке: отдельная колонка справа остаётся меню */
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
	.take.on {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent);
	}
	.dots {
		width: 40px;
		height: 40px;
		display: grid;
		place-items: center;
		border-radius: var(--r-sm);
		color: var(--dim);
		cursor: pointer;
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
		padding: 0 var(--sp-6);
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
	.hint {
		font-size: var(--fs-xs);
		line-height: 1.4;
		margin-top: var(--sp-2);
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
	/* Кнопка с временем шире прежней: на узких экранах отпускаем её на свою строку */
	@media (max-width: 430px) {
		.med {
			flex-wrap: wrap;
			row-gap: var(--sp-4);
		}
		.med-actions {
			margin-left: auto;
		}
	}
	@media (max-width: 380px) {
		.med {
			padding: var(--sp-4) var(--sp-5);
			gap: var(--sp-4);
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
			padding: 0 var(--sp-3);
		}
	}
</style>
