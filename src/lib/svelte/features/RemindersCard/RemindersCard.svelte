<script>
	/**
	 * RemindersCard — типовой модуль «Напоминания».
	 *
	 * Один и тот же компонент рисует и «Напоминания», и «Витамины», и «Приём врача»:
	 * разница только в настройках экземпляра (название и иконка), а список у каждого
	 * свой — напоминания привязаны к модулю через moduleId, а не к странице.
	 *
	 * Сверху вниз: сначала то, что предстоит, затем то, что уже прошло, и внизу —
	 * кнопка добавления. Список читается как расписание, а действие всегда на одном
	 * месте, сколько бы записей ни накопилось.
	 *
	 * Новая запись вводится в нижней шторке из трёх строк: текст; одно поле «когда»
	 * (дата и время в общей рамке) и переключатель «Регулярно» рядом с ним; кнопки
	 * «Отмена» и «Создать». Время берём локальное,
	 * храним ISO: день считается по локальной дате, а сравнивать записи между
	 * устройствами нужно в одном формате.
	 *
	 * Повтор — это серия, а не копии: у записи одно «следующее наступление», отметка
	 * «сделано» сдвигает его на ближайшие сутки вперёд от указанного часа. Серия
	 * отсчитывается от выбранной даты, а не от момента создания записи.
	 */
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiSheet from '$lib/svelte/ui/UiSheet/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import { trackerState, toastState } from '$lib/svelte/state/index.js';
	import {
		addDays,
		dateToStr,
		eventDay,
		fmtDateHuman,
		fmtT,
		repeatFrom,
		toIso,
		todayStr,
		upcomingSlot
	} from '$lib/js/Date/index.js';

	let { instance = null, title = null, icon = '', cardId = '' } = $props();

	const settings = $derived(instance?.settings || {});
	const heading = $derived(title || settings.title || 'Напоминания');
	const cardIcon = $derived(icon || settings.icon || 'bell');

	/**
	 * Граница «прошло / предстоит» зависит от часов: пересчитываем её раз в минуту,
	 * иначе строка не переедет в другую группу без перезагрузки страницы.
	 */
	let clock = $state(Date.now());

	$effect(() => {
		const timer = setInterval(() => (clock = Date.now()), 60_000);
		return () => clearInterval(timer);
	});

	const mine = $derived(trackerState.remindersFor(instance?.id || ''));

	const upcoming = $derived(
		mine
			.filter((r) => !r.done && new Date(r.time).getTime() > clock)
			.sort((a, b) => new Date(a.time) - new Date(b.time))
	);

	const passed = $derived(
		mine
			.filter((r) => r.done || new Date(r.time).getTime() <= clock)
			.sort((a, b) => new Date(b.time) - new Date(a.time))
	);

	/** Черновик живёт только пока шторка открыта: закрыли — забыли недописанное */
	let sheetOpen = $state(false);
	let draft = $state('');
	let date = $state('');
	let time = $state('');
	let regular = $state(false);

	function dayLabel(iso) {
		const day = eventDay(iso);
		if (day === todayStr()) return 'Сегодня';
		if (day === dateToStr(addDays(new Date(), 1))) return 'Завтра';
		if (day === dateToStr(addDays(new Date(), -1))) return 'Вчера';
		return fmtDateHuman(day);
	}

	/** Одна строка под названием: когда и, если серия, то как часто */
	function whenLabel(r) {
		const base = `${dayLabel(r.time)} · ${fmtT(r.time)}`;
		return r.repeat === 'daily' ? `${base} · ежедневно` : base;
	}

	function openCreate() {
		const slot = upcomingSlot();
		draft = '';
		date = slot.date;
		time = slot.time;
		regular = false;
		sheetOpen = true;
	}

	/** Один и тот же жест для «Отмена» и для тапа по фону: недописанное забываем */
	function reset() {
		sheetOpen = false;
		draft = '';
		regular = false;
	}

	function save() {
		const text = draft.trim();
		if (!text) {
			toastState.push('Введите текст напоминания', 'warn');
			return;
		}

		let iso = toIso(date, time);
		if (!iso) {
			toastState.push('Укажите дату и время', 'warn');
			return;
		}

		if (regular) {
			/* Серия отсчитывается от указанной даты: если она уже в прошлом,
			   первой точкой станет ближайшее будущее наступление этого же часа */
			iso = repeatFrom(iso);
		} else if (new Date(iso).getTime() <= Date.now()) {
			toastState.push('Это время уже прошло — выберите будущее', 'warn');
			return;
		}

		trackerState.addReminder({
			moduleId: instance?.id || null,
			title: text,
			time: iso,
			repeat: regular ? 'daily' : 'once'
		});
		toastState.push(
			regular ? 'Напоминание создано, будет повторяться' : 'Напоминание создано',
			'ok'
		);
		reset();
	}

	/** Разовое — просто снимаем/ставим отметку; повторяющееся — отмечаем раз и уезжаем на сутки */
	function toggleDone(r) {
		if (r.done) {
			trackerState.setReminderDone(r.id, false);
			return;
		}
		const next = trackerState.setReminderDone(r.id, true);
		if (next) toastState.push(`Следующее — ${dayLabel(next).toLowerCase()}, ${fmtT(next)}`, 'info');
	}

	function remove(r) {
		trackerState.removeReminder(r.id);
		toastState.push('Напоминание удалено', 'info');
	}

	/** Курсор сразу в поле: шторку открывают, чтобы писать, а не чтобы смотреть */
	function focusOnMount(node) {
		requestAnimationFrame(() => node.focus());
	}
</script>

<UiCard title={heading} icon={cardIcon} collapsible {cardId}>
	{#if upcoming.length}
		<p class="group muted">Предстоят</p>
		<ul class="list">
			{#each upcoming as r (r.id)}
				<li>
					<button
						class="check"
						onclick={() => toggleDone(r)}
						aria-label="Отметить выполненным"
						type="button"
					>
						<UiIcon name="clock" size={14} />
					</button>
					<span class="txt">
						<span class="name">{r.title}</span>
						<span class="when muted">{whenLabel(r)}</span>
					</span>
					<button class="del" onclick={() => remove(r)} aria-label="Удалить" type="button">
						<UiIcon name="trash" size={14} />
					</button>
				</li>
			{/each}
		</ul>
	{/if}

	{#if passed.length}
		<p class="group muted">Прошли</p>
		<ul class="list">
			{#each passed as r (r.id)}
				<li class:done={r.done}>
					<button
						class="check"
						class:on={r.done}
						onclick={() => toggleDone(r)}
						aria-label={r.done ? 'Снять отметку' : 'Отметить выполненным'}
						type="button"
					>
						{#if r.done}<UiIcon name="check" size={14} />{/if}
					</button>
					<span class="txt">
						<span class="name">{r.title}</span>
						<span class="when muted" class:late={!r.done}>{whenLabel(r)}</span>
					</span>
					<button class="del" onclick={() => remove(r)} aria-label="Удалить" type="button">
						<UiIcon name="trash" size={14} />
					</button>
				</li>
			{/each}
		</ul>
	{/if}

	{#if !mine.length}
		<p class="muted empty">
			Пока пусто — добавьте первое напоминание. Оно появится здесь, а когда время наступит, его
			покажет колокольчик в шапке.
		</p>
	{/if}

	<UiButton variant="soft" icon="plus" block onclick={openCreate}>Добавить напоминания</UiButton>
</UiCard>

<UiSheet bind:open={sheetOpen} title="Новое напоминание" onclose={reset}>
	<div class="form">
		<input
			class="input"
			bind:value={draft}
			placeholder="Например, приём у педиатра"
			maxlength="80"
			aria-label="Текст напоминания"
			use:focusOnMount
		/>

		<div class="row">
			<!-- Дата и время — одно поле: общая рамка, два значения через разделитель -->
			<div class="when">
				<input class="input day" type="date" bind:value={date} aria-label="Дата" />
				<span class="sep" aria-hidden="true"></span>
				<input class="input hour" type="time" bind:value={time} aria-label="Время" />
			</div>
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
				Каждый день, начиная с {date ? fmtDateHuman(date) : 'выбранной даты'}
			</p>
		{/if}
	</div>

	{#snippet footer()}
		<div class="actions">
			<UiButton variant="ghost" onclick={reset}>Отмена</UiButton>
			<UiButton variant="primary" onclick={save}>Создать</UiButton>
		</div>
	{/snippet}
</UiSheet>

<style>
	.group {
		font-size: var(--fs-xs);
		text-transform: uppercase;
		letter-spacing: 0.04em;
		margin: var(--sp-5) 0 var(--sp-3);
	}
	.group:first-child {
		margin-top: 0;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
		margin-bottom: var(--sp-5);
	}
	li {
		display: flex;
		align-items: center;
		gap: var(--sp-4);
		min-height: 44px;
		padding: var(--sp-4);
		border-radius: var(--r-md);
		background: var(--card2);
	}
	.check {
		width: 24px;
		height: 24px;
		border-radius: 50%;
		border: 1.5px solid var(--border);
		background: transparent;
		color: var(--dim);
		display: grid;
		place-items: center;
		flex-shrink: 0;
		cursor: pointer;
	}
	.check.on {
		border-color: var(--mint);
		color: var(--mint);
	}
	.txt {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.name {
		font-size: var(--fs-md);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	li.done .name {
		text-decoration: line-through;
		opacity: 0.55;
	}
	.when {
		font-size: var(--fs-xs);
	}
	.when.late {
		color: var(--accent);
	}
	.del {
		border: none;
		background: transparent;
		color: var(--dim);
		width: 32px;
		height: 32px;
		display: grid;
		place-items: center;
		cursor: pointer;
		flex-shrink: 0;
	}
	.empty {
		line-height: 1.45;
		margin-bottom: var(--sp-5);
	}

	.form {
		display: flex;
		flex-direction: column;
		gap: var(--sp-4);
	}
	/* Поле «когда» тянется, кнопка повторения прижата к правому краю и равна ему по высоте */
	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: var(--sp-4);
		align-items: stretch;
	}
	.when {
		display: flex;
		align-items: center;
		min-height: var(--tap);
		padding: 0 var(--sp-3);
		border: 1px solid var(--border);
		border-radius: var(--r-md);
		background: var(--card2);
	}
	.when:focus-within {
		border-color: var(--accent);
	}
	/* Внутри общей рамки поля теряют собственные границы и фон */
	.when .input {
		width: auto;
		min-height: 44px;
		padding: 0;
		border: none;
		border-radius: 0;
		background: transparent;
		color: var(--text);
		font-size: var(--fs-base);
	}
	.when .day {
		flex: 1 1 auto;
		min-width: 0;
	}
	.when .hour {
		flex: 0 0 auto;
	}
	.sep {
		flex: 0 0 auto;
		width: 1px;
		height: 20px;
		margin: 0 var(--sp-3);
		background: var(--border);
	}
	.repeat {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--sp-2);
		min-height: var(--tap);
		padding: 0 var(--sp-5);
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
	}
	@media (max-width: 380px) {
		.row {
			grid-template-columns: 1fr;
		}
	}
	.actions {
		display: flex;
		gap: var(--sp-4);
	}
	.actions :global(.btn) {
		flex: 1;
	}
</style>
