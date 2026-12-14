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
	 * (нативный datetime-local — дата и время одним контролом) и переключатель
	 * «Регулярно» в той же строке справа; кнопки «Отмена» и «Создать». Время берём локальное,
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
	import { instanceInfo } from '$lib/js/Modules/index.js';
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
	/** Значение нативного `datetime-local`: 'YYYY-MM-DDTHH:MM', локальные дата и время одним полем */
	let when = $state('');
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
		when = `${slot.date}T${slot.time}`;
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

		/* Поле отдаёт 'YYYY-MM-DDTHH:MM' без секунд и зоны: разнимаем на дату и время,
		   toIso собирает из них локальную метку так же, как раньше два отдельных поля */
		let iso = when ? toIso(when.slice(0, 10), when.slice(11, 16)) : null;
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

		const id = trackerState.addReminder({
			moduleId: instance?.id || null,
			title: text,
			time: iso,
			repeat: regular ? 'daily' : 'once'
		});
		toastState.pushUndo(
			regular ? 'Напоминание создано, будет повторяться' : 'Напоминание создано',
			() => trackerState.removeReminder(id)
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

<UiCard title={heading} icon={cardIcon} collapsible {cardId} info={instanceInfo(instance)}>
	{#snippet aside()}
		<!-- «Добавить» живёт в шапке рядом с «?»: это действие блока, а не его содержимое.
		     Кнопка круглая и без подписи — подпись не влезает рядом с названием, а «+»
		     в ряду действий читается без пояснений. Так же устроена аптечка. -->
		<button
			class="add-btn"
			type="button"
			onclick={openCreate}
			aria-label="Добавить напоминание"
			title="Добавить напоминание"
		>
			<UiIcon name="plus" size={18} />
		</button>
	{/snippet}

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
			Пока пусто — добавьте первое напоминание кнопкой «+» в шапке. Оно появится здесь, а когда
			время наступит, его покажет колокольчик в шапке.
		</p>
	{/if}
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
			<!-- Одно нативное поле на дату и время; «Регулярно» стоит в этой же строке справа -->
			<input class="input when" type="datetime-local" bind:value={when} aria-label="Когда напомнить" />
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
			<UiButton variant="ghost" onclick={reset}>Отмена</UiButton>
			<UiButton variant="primary" onclick={save}>Создать</UiButton>
		</div>
	{/snippet}
</UiSheet>

<style>
	/* Круглая кнопка шапки того же размера, что «?» в UiCard: действия блока стоят в одном ряду */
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
		transition:
			background var(--dur-fast) ease,
			color var(--dur-fast) ease;
	}
	.add-btn:hover,
	.add-btn:active {
		background: var(--card2);
		color: var(--text);
	}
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
	/* Поле занимает всю ширину строки минус кнопку; та же высота и радиус, что у .input.
	   Отступы шире обычного .input: значения и иконка пикера не должны липнуть к рамке */
	.when {
		min-width: 0;
		padding: 0 var(--sp-5) 0 var(--sp-6);
		font-variant-numeric: tabular-nums;
	}
	/* Иконка календаря живёт отдельным псевдоэлементом и игнорирует padding — отодвигаем её саму */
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
		/* Иконка часов не должна упираться в рамку: боковой зазор не меньше
		   вертикального воздуха 48px-кнопки и шире, чем у .input */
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
	/* Строку не ломаем ни на какой ширине: поджимаем кнопку, чтобы «Регулярно» осталось справа */
	@media (max-width: 380px) {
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
	.actions {
		display: flex;
		gap: var(--sp-4);
	}
	.actions :global(.btn) {
		flex: 1;
	}
</style>
