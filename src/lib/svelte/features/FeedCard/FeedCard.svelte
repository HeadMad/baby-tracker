<script>
	/**
	 * FeedCard — модуль «Кормление».
	 *
	 * Грудь: две плитки; у последней по времени — маркер в углу (только когда оба таймера стоят).
	 * Вместо подсказки «нажмите, чтобы начать» показываем, сколько длилось последнее кормление.
	 * Бутылочка: радиокнопки содержимого, объём — contenteditable (цифры, до 4 знаков),
	 * пресеты 60/90/120, сверху — плашка о последнем кормлении бутылочкой.
	 *
	 * Способ кормления переключает кнопка в шапке блока (aside), а не табы в теле: табы съедали
	 * строку над содержимым, а режим нужно видеть и у свёрнутой карточки. Надпись на кнопке
	 * называет то, куда она ведёт, — чем кормят сейчас, видно по самому телу.
	 */
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiTimer from '$lib/svelte/ui/UiTimer/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import { trackerState, toastState } from '$lib/svelte/state/index.js';
	import { fmtT, eventDay, todayStr, dateToStr, addDays } from '$lib/js/Date/index.js';
	import { fmtDur } from '$lib/js/Format/index.js';
	import { moduleInfo } from '$lib/js/Modules/index.js';

	let { title = 'Кормление', cardId = '' } = $props();

	/* Ручной ввод — до четырёх цифр; степперы упираются в 400 */
	const VOL_MAX = 9999;
	const VOL_STEP_MAX = 400;
	const VOL_DIGITS = 4;
	const VOL_STEP = 10;

	let mode = $state('breast');
	/* Кнопка в шапке подписана тем режимом, в который переключит */
	const nextMode = $derived(mode === 'breast' ? 'bottle' : 'breast');
	let volume = $state(90);
	let content = $state('milk');

	const settings = $derived(trackerState.moduleSettings(cardId));
	const dual = $derived(!!settings.dual);

	const left = $derived(trackerState.breastActive('left'));
	const right = $derived(trackerState.breastActive('right'));

	/* Таймеры стоят — только тогда показываем маркер последней груди */
	const timersIdle = $derived(!left && !right);

	/* Последнее кормление этой грудью: время окончания + длительность */
	function lastFor(side) {
		const list = trackerState.db.feedings.filter((f) => f.mode === 'breast' && f.side === side && f.end);
		if (!list.length) return null;
		const rec = list.sort((a, b) => new Date(b.end) - new Date(a.end))[0];
		/* Время пауз в длительность не входит: его копит pausedMs, пока таймер ждал */
		return { end: rec.end, durMs: new Date(rec.end) - new Date(rec.start) - (rec.pausedMs || 0) };
	}

	const lastLeft = $derived(lastFor('left'));
	const lastRight = $derived(lastFor('right'));

	const lastSide = $derived.by(() => {
		if (!lastLeft && !lastRight) return null;
		if (!lastLeft) return 'right';
		if (!lastRight) return 'left';
		return new Date(lastLeft.end) >= new Date(lastRight.end) ? 'left' : 'right';
	});

	const lastBottle = $derived(
		trackerState.db.feedings
			.filter((f) => f.mode === 'bottle')
			.sort((a, b) => new Date(b.start) - new Date(a.start))[0] || null
	);

	const lastBottleKind = $derived(lastBottle?.content === 'formula' ? 'смесь' : 'молоко');

	/* Когда: сегодня — только время, вчера — «вчера», дальше — «9 декабря» + время */
	const lastBottleWhen = $derived.by(() => {
		const lb = lastBottle;
		if (!lb) return '';
		const day = eventDay(lb.start);
		if (day === todayStr()) return fmtT(lb.start);
		if (day === dateToStr(addDays(new Date(), -1))) return `вчера, ${fmtT(lb.start)}`;
		const human = new Date(lb.start).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
		return `${human}, ${fmtT(lb.start)}`;
	});

	/* «130 миллилитров», «1 миллилитр», «2 миллилитра» */
	function mlWord(n) {
		const tail = Math.abs(n) % 100;
		const last = tail % 10;
		if (tail > 10 && tail < 20) return 'миллилитров';
		if (last === 1) return 'миллилитр';
		if (last >= 2 && last <= 4) return 'миллилитра';
		return 'миллилитров';
	}
	const volumeText = (v) => `${v} ${mlWord(v)}`;

	function toggleSide(side) {
		const otherKey = side === 'left' ? 'right' : 'left';
		/* Состояние второй груди читаем до переключения: старт одной её закрывает */
		const otherWasActive = !dual && trackerState.breastActive(otherKey);

		const res = trackerState.breastToggle(side, dual);
		const label = side === 'left' ? 'левая' : 'правая';

		if (res.status === 'stopped') {
			/* Запись уже в дневнике — тост даёт пять секунд, чтобы её убрать */
			toastState.pushUndo('Кормление сохранено', () => trackerState.removeRecord('feedings', res.id));
			return;
		}
		/* Пауза была короче пяти минут: продолжаем ту же запись, а не начинаем новую */
		if (res.status === 'resumed') {
			toastState.push(`Грудь ${label} — продолжаем кормление`, 'ok');
			return;
		}
		toastState.push(
			otherWasActive
				? `Грудь ${label} — таймер пошёл, вторая остановлена`
				: `Грудь ${label} — таймер пошёл`,
			'ok'
		);
	}

	/* Тап по маркеру последней груди — тост со временем и длительностью */
	function showLastSide(side) {
		const rec = side === 'left' ? lastLeft : lastRight;
		const label = side === 'left' ? 'левая' : 'правая';
		if (!rec) {
			toastState.push(`Последняя грудь — ${label}`, 'ok');
			return;
		}
		toastState.push(`Последняя грудь — ${label}, в ${fmtT(rec.end)} · ${fmtDur(rec.durMs)}`, 'ok');
	}

	/* ── Объём бутылочки ── */

	let volumeEl = $state(null);
	let editingVolume = $state(false);

	const clampManual = (v) => Math.min(VOL_MAX, Math.max(0, Math.round(Number(v) || 0)));
	const digitsOnly = (s) => String(s ?? '').replace(/\D/g, '').slice(0, VOL_DIGITS);

	/* Степперы: вверх — до 400, вниз — от любого значения */
	function bump(delta) {
		if (delta > 0 && volume >= VOL_STEP_MAX) return;
		const next = volume + delta;
		const capped = delta > 0 ? Math.min(VOL_STEP_MAX, next) : next;
		volume = clampManual(capped);
	}

	/* Пресет ставит значение при любом текущем объёме */
	function setVolume(v) {
		volume = clampManual(v);
	}

	const canDec = $derived(volume > 0);
	const canInc = $derived(volume < VOL_STEP_MAX);

	/* Значение живёт в contenteditable — синхронизируем текст, пока не редактируем */
	$effect(() => {
		const el = volumeEl;
		const v = volume;
		const editing = editingVolume;
		if (el && !editing) el.textContent = String(v);
	});

	function caretToEnd(el) {
		const range = document.createRange();
		range.selectNodeContents(el);
		range.collapse(false);
		const sel = window.getSelection();
		if (!sel) return;
		sel.removeAllRanges();
		sel.addRange(range);
	}

	function selectVolume() {
		if (!volumeEl) return;
		const range = document.createRange();
		range.selectNodeContents(volumeEl);
		const sel = window.getSelection();
		if (!sel) return;
		sel.removeAllRanges();
		sel.addRange(range);
	}

	function onVolumeFocus() {
		editingVolume = true;
		requestAnimationFrame(selectVolume);
	}

	function onVolumeInput() {
		if (!volumeEl) return;
		const clean = digitsOnly(volumeEl.textContent);
		if (clean !== volumeEl.textContent) {
			volumeEl.textContent = clean;
			caretToEnd(volumeEl);
		}
	}

	function commitVolume() {
		if (!editingVolume) return;
		editingVolume = false;
		if (!volumeEl) return;
		const raw = digitsOnly(volumeEl.textContent);
		if (raw === '') {
			volumeEl.textContent = String(volume);
			return;
		}
		volume = clampManual(raw);
	}

	function onVolumeKey(e) {
		if (e.key === 'Enter') {
			e.preventDefault();
			volumeEl?.blur();
		} else if (e.key === 'Escape') {
			e.preventDefault();
			if (volumeEl) volumeEl.textContent = String(volume);
			editingVolume = false;
			volumeEl?.blur();
		}
	}

	function switchMode() {
		mode = nextMode;
	}

	function saveBottle() {
		if (volume <= 0) {
			toastState.push('Укажите объём бутылочки', 'warn');
			return;
		}
		const id = trackerState.addBottle(volume, content);
		toastState.pushUndo(`Бутылочка ${volume} мл сохранена`, () => trackerState.removeRecord('feedings', id));
		volume = 90;
	}
</script>

<UiCard title={title} icon="breast" collapsible {cardId} info={moduleInfo('feed')}>
	{#snippet aside({ collapsed })}
		<!-- У свёрнутой карточки тела не видно: переключение сменило бы режим молча. Пусть сначала
		     развернут — тап по названию блока -->
		{#if !collapsed}
			<button
				type="button"
				class="mode-switch"
				onclick={switchMode}
				title={nextMode === 'bottle' ? 'Переключить на бутылочку' : 'Переключить на грудь'}
				aria-label={nextMode === 'bottle' ? 'Переключить на бутылочку' : 'Переключить на грудь'}
			>
				<span class="mode-switch-icon"><UiIcon name={nextMode} size={15} /></span>
				<span class="mode-switch-label">{nextMode === 'bottle' ? 'Бутылочка' : 'Грудь'}</span>
			</button>
		{/if}
	{/snippet}

	{#if mode === 'breast'}
		<div class="sides">
			{#each [{ key: 'left', label: 'Левая', last: lastLeft }, { key: 'right', label: 'Правая', last: lastRight }] as side (side.key)}
				{@const act = side.key === 'left' ? left : right}
				<div class="side" class:active={!!act}>
					{#if timersIdle && lastSide === side.key && side.last}
						<button
							type="button"
							class="badge"
							onclick={() => showLastSide(side.key)}
							title="Кормили этой грудью последней"
							aria-label="Кормили этой грудью последней, {fmtT(side.last.end)}"
						>
							<span class="badge-dot" aria-hidden="true"></span>
						</button>
					{/if}

					<button type="button" class="side-main" onclick={() => toggleSide(side.key)}>
						<span class="side-label">{side.label}</span>
						{#if act}
							<UiTimer start={act.start} size={22} skipMs={act.pausedMs || 0} />
							<span class="side-note">нажмите, чтобы закончить</span>
						{:else if side.last}
							<span class="side-time">Последняя {fmtT(side.last.end)}</span>
							<span class="side-dur">{fmtDur(side.last.durMs)}</span>
						{:else}
							<span class="side-time">—</span>
							<span class="side-dur">не кормили</span>
						{/if}
					</button>
				</div>
			{/each}
		</div>

	{:else}
		<div class="bottle">
			<!-- Плашка о последнем кормлении бутылочкой -->
			{#if lastBottle}
				<div class="last-note">
					<span class="last-note-title">Последнее кормление</span>
					<span class="last-note-line">
						<span class="last-note-when">{lastBottleWhen}</span>
						<span class="last-note-kind">{lastBottleKind}</span>
						<span class="last-note-value">{volumeText(lastBottle.volume)}</span>
					</span>
				</div>
			{/if}

			<!-- Содержимое бутылочки: радиокнопки в одну строку -->
			<div class="content-row">
				<div class="radio-row" role="radiogroup" aria-label="Содержимое бутылочки">
					{#each [{ value: 'milk', label: 'Грудное молоко' }, { value: 'formula', label: 'Смесь' }] as opt (opt.value)}
						<label class="radio" class:on={content === opt.value}>
							<input
								type="radio"
								name="bottle-content"
								value={opt.value}
								checked={content === opt.value}
								onchange={() => (content = opt.value)}
							/>
							<span class="dot" aria-hidden="true"></span>
							<span class="radio-text">{opt.label}</span>
						</label>
					{/each}
				</div>
			</div>

			<div class="bottle-form">
				<!-- Левая половина: [-] + редактируемое значение + [+] -->
				<div class="vol-control">
					<button
						type="button"
						class="step"
						disabled={!canDec}
						onclick={() => bump(-VOL_STEP)}
						aria-label="Меньше на 10 мл"
					>
						<UiIcon name="minus" size={18} />
					</button>

					<div class="vol-value">
						<span
							class="num mono"
							class:editing={editingVolume}
							contenteditable="true"
							role="textbox"
							tabindex="0"
							inputmode="numeric"
							spellcheck="false"
							aria-label="Объём в миллилитрах"
							bind:this={volumeEl}
							onfocus={onVolumeFocus}
							oninput={onVolumeInput}
							onblur={commitVolume}
							onkeydown={onVolumeKey}
						></span>
						<span class="unit">мл</span>
					</div>

					<button
						type="button"
						class="step"
						disabled={!canInc}
						onclick={() => bump(VOL_STEP)}
						aria-label="Больше на 10 мл"
					>
						<UiIcon name="plus" size={18} />
					</button>
				</div>

				<!-- Правая половина: пресеты 60, 90, 120 на три равные колонки -->
				<div class="presets-control">
					{#each [60, 90, 120] as preset (preset)}
						<button
							type="button"
							class="preset"
							class:on={volume === preset}
							onclick={() => setVolume(preset)}
							aria-label="{preset} мл"
						>
							{preset}
						</button>
					{/each}
				</div>
			</div>

			<div class="save-row">
				<UiButton variant="primary" block icon="check" onclick={saveBottle} label="Сохранить кормление" />
			</div>
		</div>
	{/if}
</UiCard>

<style>
	/* ── Переключатель способа кормления ── */
	/* Живёт в шапке: в теле — только таймеры или форма. Подпись называет то, куда кнопка ведёт:
	   текущий режим виден по самому телу. Ширину не фиксируем — правая часть шапки прижата
	   к краю, поэтому смена слова двигает только левый край кнопки, а не название блока */
	.mode-switch {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--sp-2);
		min-height: 30px;
		padding: 0 var(--sp-3);
		background: transparent;
		border: 1px solid var(--border);
		border-radius: var(--r-pill);
		color: var(--dim);
		font-size: var(--fs-xs);
		font-weight: 700;
		white-space: nowrap;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			background var(--dur-fast) ease,
			color var(--dur-fast) ease,
			border-color var(--dur-fast) ease;
	}
	.mode-switch:hover {
		color: var(--text);
	}
	.mode-switch:active {
		background: var(--accent-soft);
		border-color: var(--accent);
		color: var(--accent);
	}
	/* В узкой шапке иконка рядом с подписью выдавливает название блока в многоточие:
	   до 360px остаётся она одна (бутылочка или грудь), с 360px — только слово */
	.mode-switch-icon {
		display: none;
		place-items: center;
	}
	@media (max-width: 359px) {
		.mode-switch {
			min-width: 32px;
			min-height: 32px;
			padding: 0;
		}
		.mode-switch-icon {
			display: grid;
		}
		.mode-switch-label {
			display: none;
		}
	}

	/* ── Плитки груди ── */
	.sides {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--sp-5);
	}
	.side {
		position: relative;
		display: flex;
		border-radius: var(--r-lg);
		background: var(--card2);
		border: 1px solid var(--border);
		color: var(--text);
		transition:
			background var(--dur-fast) ease,
			border-color var(--dur-fast) ease;
	}
	.side.active {
		background: var(--accent-soft);
		border-color: var(--accent);
		color: var(--accent);
	}
	.side-main {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		min-height: 84px;
		padding: var(--sp-4);
		background: transparent;
		border: none;
		border-radius: inherit;
		color: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
	}
	.side-main:active {
		background: rgb(0 0 0 / 0.12);
	}
	.side-label {
		font-size: var(--fs-md);
		font-weight: 700;
	}
	.side-time {
		font-size: var(--fs-sm);
		color: var(--dim);
	}
	.side.active .side-time {
		color: var(--accent);
	}
	.side-note {
		font-size: var(--fs-xs);
		color: var(--dim);
		opacity: 0.8;
	}
	/* Длительность последнего кормления — вместо подсказки про старт */
	.side-dur {
		font-size: var(--fs-xs);
		font-weight: 600;
		color: var(--dim);
	}

	/* Маркер последней груди: крупная невидимая кнопка, видна только точка */
	.badge {
		position: absolute;
		top: 0;
		right: 0;
		width: 44px;
		height: 44px;
		display: grid;
		place-items: center;
		padding: 0;
		background: transparent;
		border: none;
		border-radius: 50%;
		cursor: pointer;
		color: var(--accent);
		-webkit-tap-highlight-color: transparent;
	}
	.badge-dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 3px var(--accent-soft);
		transition: transform var(--dur-fast) var(--ease);
	}
	.badge:active .badge-dot {
		transform: scale(0.82);
	}
	.badge:focus-visible .badge-dot {
		outline: 2px solid var(--accent);
		outline-offset: 3px;
	}

	/* ── Бутылочка: блоки идут одним столбцом ── */
	/* Раньше первый блок отбивался от табов собственным полем; теперь воздух под шапкой один
	   для обеих веток, а расстояния внутри держит gap — как в остальных карточках */
	.bottle {
		display: flex;
		flex-direction: column;
		gap: var(--sp-6);
	}

	/* ── Плашка последнего кормления бутылочкой ── */
	.last-note {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: var(--sp-3) var(--sp-4);
		background: var(--card2);
		border: 1px solid var(--border);
		border-radius: var(--r-lg);
	}
	.last-note-title {
		font-size: var(--fs-sm);
		font-weight: 600;
		color: var(--dim);
	}
	.last-note-line {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: var(--sp-2);
		font-size: var(--fs-sm);
		color: var(--text);
	}
	.last-note-when,
	.last-note-kind {
		color: var(--text);
	}
	.last-note-value {
		font-weight: 800;
		color: var(--text);
	}

	/* ── Радиокнопки содержимого ── */
	.content-row {
		margin: 0;
	}
	.radio-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--sp-2) var(--sp-6);
		padding: var(--sp-2) 0;
	}
	.radio {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: var(--sp-2);
		padding: var(--sp-1) 0;
		cursor: pointer;
		user-select: none;
		-webkit-tap-highlight-color: transparent;
	}
	.radio input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}
	.dot {
		position: relative;
		width: 20px;
		height: 20px;
		flex-shrink: 0;
		border-radius: 50%;
		border: 2px solid var(--border);
		display: grid;
		place-items: center;
		transition:
			border-color var(--dur-fast) ease,
			background var(--dur-fast) ease;
	}
	.dot::after {
		content: '';
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--accent);
		transform: scale(0);
		transition: transform var(--dur-fast) var(--ease);
	}
	/* Ширина текста не меняется при переключении — выделение только цветом */
	.radio-text {
		font-size: var(--fs-md);
		font-weight: 600;
		color: var(--dim);
		transition: color var(--dur-fast) ease;
	}
	.radio.on .dot {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.radio.on .dot::after {
		transform: scale(1);
	}
	.radio.on .radio-text {
		color: var(--text);
	}
	.radio input:focus-visible ~ .dot {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}

	/* ── Блок бутылочки: две половины строки ── */
	.bottle-form {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--sp-4);
	}
	.vol-control {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--sp-2);
		background: var(--card2);
		border: 1px solid var(--border);
		border-radius: var(--r-lg);
		padding: var(--sp-2) var(--sp-3);
		min-height: 52px;
	}
	.step {
		width: 36px;
		height: 36px;
		flex-shrink: 0;
		display: grid;
		place-items: center;
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: var(--r-md);
		color: var(--text);
		cursor: pointer;
		transition: opacity var(--dur-fast) ease;
	}
	.step:active:not(:disabled) {
		background: var(--card2);
	}
	.step:disabled {
		opacity: 0.4;
		cursor: default;
	}

	.vol-value {
		display: inline-flex;
		align-items: baseline;
		gap: 3px;
		min-width: 0;
	}
	.num {
		min-width: 3ch;
		text-align: center;
		font-size: 24px;
		font-weight: 800;
		line-height: 1.1;
		color: var(--text);
		border-radius: 6px;
		padding: 0 2px;
		cursor: text;
		outline: none;
		transition: background var(--dur-fast) ease;
		caret-color: var(--accent);
	}
	.num.editing {
		background: var(--accent-soft);
	}
	.unit {
		font-size: var(--fs-xs);
		color: var(--dim);
		font-weight: 600;
	}

	.presets-control {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: var(--sp-2);
		align-items: center;
	}
	.preset {
		background: var(--card2);
		border: 1px solid var(--border);
		border-radius: var(--r-lg);
		font-size: var(--fs-sm);
		font-weight: 700;
		color: var(--text);
		cursor: pointer;
		display: grid;
		place-items: center;
		min-height: 52px;
	}
	.preset:active {
		background: var(--card);
	}
	.preset.on {
		background: var(--accent-soft);
		border-color: var(--accent);
		color: var(--accent);
	}

	.save-row :global(.btn) {
		min-height: var(--tap);
		font-size: var(--fs-md);
	}
</style>
