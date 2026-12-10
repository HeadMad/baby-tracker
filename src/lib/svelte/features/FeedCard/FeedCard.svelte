<script>
	/**
	 * FeedCard — модуль «Кормление».
	 *
	 * Грудь: две плитки сторон, у последней по времени — бейдж «последняя».
	 * Бутылочка: радиокнопки содержимого в строку, объём — редактируемое поле
	 * (contenteditable, только цифры, до 4 знаков), пресеты 60/90/120.
	 * Последний приём за сегодня показывается в шапке карточки справа от названия.
	 */
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiSegmented from '$lib/svelte/ui/UiSegmented/index.js';
	import UiTimer from '$lib/svelte/ui/UiTimer/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import { trackerState, toastState } from '$lib/svelte/state/index.js';
	import { fmtT } from '$lib/js/Date/index.js';

	let { title = 'Кормление', cardId = '' } = $props();

	const VOL_MIN = 0;
	/* Ручной ввод — до четырёх цифр, без привязки к «детским» объёмам */
	const VOL_MAX = 9999;
	const VOL_DIGITS = 4;
	const VOL_STEP = 10;

	let mode = $state('breast');
	let volume = $state(90);
	let content = $state('milk');

	const settings = $derived(trackerState.moduleSettings(cardId));
	const dual = $derived(!!settings.dual);

	const left = $derived(trackerState.breastActive('left'));
	const right = $derived(trackerState.breastActive('right'));

	function lastFor(side) {
		const list = trackerState.db.feedings.filter((f) => f.mode === 'breast' && f.side === side && f.end);
		if (!list.length) return null;
		return list.sort((a, b) => new Date(b.end) - new Date(a.end))[0].end;
	}

	const lastLeft = $derived(lastFor('left'));
	const lastRight = $derived(lastFor('right'));

	/* Какая грудь кормила последней — на её плитке бейдж */
	const lastSide = $derived.by(() => {
		if (!lastLeft && !lastRight) return null;
		if (!lastLeft) return 'right';
		if (!lastRight) return 'left';
		return new Date(lastLeft) >= new Date(lastRight) ? 'left' : 'right';
	});

	const lastBottle = $derived(
		trackerState.db.feedings.filter((f) => f.mode === 'bottle').sort((a, b) => new Date(b.start) - new Date(a.start))[0] || null
	);

	/* В шапку попадает только сегодняшний приём */
	const lastBottleToday = $derived.by(() => {
		const lb = lastBottle;
		if (!lb) return null;
		const d = new Date(lb.start);
		const now = new Date();
		const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
		return sameDay ? lb : null;
	});

	function toggleSide(side) {
		const wasActive = trackerState.breastActive(side);
		const otherKey = side === 'left' ? 'right' : 'left';
		const otherWasActive = !dual && trackerState.breastActive(otherKey);

		trackerState.breastToggle(side, dual);

		if (wasActive) {
			toastState.push('Кормление сохранено', 'ok');
			return;
		}
		if (otherWasActive) {
			const label = side === 'left' ? 'левая' : 'правая';
			toastState.push(`Грудь ${label} — таймер пошёл, вторая остановлена`, 'ok');
			return;
		}
		toastState.push(`Грудь ${side === 'left' ? 'левая' : 'правая'} — таймер пошёл`, 'ok');
	}

	/* ── Объём бутылочки ── */

	let volumeEl = $state(null);
	let editingVolume = $state(false);

	const clamp = (v) => Math.min(VOL_MAX, Math.max(VOL_MIN, Math.round(Number(v) || 0)));
	const digitsOnly = (s) => String(s ?? '').replace(/\D/g, '').slice(0, VOL_DIGITS);

	function bump(delta) {
		volume = clamp(volume + delta);
	}

	function setVolume(v) {
		volume = clamp(v);
	}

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

	/* Держим в поле только цифры, не больше четырёх */
	function onVolumeInput() {
		if (!volumeEl) return;
		const clean = digitsOnly(volumeEl.textContent);
		if (clean !== volumeEl.textContent) {
			volumeEl.textContent = clean;
			caretToEnd(volumeEl);
		}
	}

	function commitVolume() {
		editingVolume = false;
		if (!volumeEl) return;
		const raw = digitsOnly(volumeEl.textContent);
		if (raw === '') {
			volumeEl.textContent = String(volume);
			return;
		}
		volume = Math.min(VOL_MAX, Number(raw));
		volumeEl.textContent = String(volume);
	}

	function onVolumeKey(e) {
		if (e.key === 'Enter') {
			e.preventDefault();
			volumeEl?.blur();
		} else if (e.key === 'Escape') {
			e.preventDefault();
			if (volumeEl) volumeEl.textContent = String(volume);
			volumeEl?.blur();
		}
	}

	function saveBottle() {
		if (volume <= 0) {
			toastState.push('Укажите объём бутылочки', 'warn');
			return;
		}
		trackerState.addBottle(volume, content);
		toastState.push(`Бутылочка ${volume} мл сохранена`, 'ok');
		volume = 90;
	}
</script>

<UiCard title={title} icon="breast" collapsible {cardId}>
	{#snippet aside()}
		{#if mode === 'bottle' && lastBottleToday}
			<span class="feed-head-note" title="Последний приём за сегодня">
				<span class="feed-head-strong">{lastBottleToday.volume} мл</span>
				<span class="feed-head-sub">
					{lastBottleToday.content === 'formula' ? 'смесь' : 'молоко'} · {fmtT(lastBottleToday.start)}
				</span>
			</span>
		{/if}
	{/snippet}

	<UiSegmented
		bind:value={mode}
		ariaLabel="Способ кормления"
		options={[
			{ value: 'breast', label: 'Грудь', icon: 'breast' },
			{ value: 'bottle', label: 'Бутылочка', icon: 'bottle' }
		]}
	/>

	{#if mode === 'breast'}
		<div class="sides">
			{#each [{ key: 'left', label: 'Левая', last: lastLeft }, { key: 'right', label: 'Правая', last: lastRight }] as side (side.key)}
				{@const act = side.key === 'left' ? left : right}
				<button class="side" class:active={!!act} onclick={() => toggleSide(side.key)}>
					{#if lastSide === side.key}
						<span class="badge" title="Этой грудью кормили последней">последняя</span>
					{/if}
					<span class="side-label">{side.label}</span>
					{#if act}
						<UiTimer start={act.start} size={22} />
						<span class="side-note">нажмите, чтобы закончить</span>
					{:else}
						<span class="side-time">{side.last ? `Последняя ${fmtT(side.last)}` : '—'}</span>
						<span class="side-note">нажмите, чтобы начать</span>
					{/if}
				</button>
			{/each}
		</div>
		{#if dual}
			<p class="hint">Можно вести обе груди одновременно — таймеры работают независимо.</p>
		{/if}
	{:else}
		<!-- Содержимое бутылочки: радиокнопки в одну строку, активная ярче, неактивная потухшая -->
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
				<button type="button" class="step" onclick={() => bump(-VOL_STEP)} aria-label="Меньше на 10 мл">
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
					>{volume}</span>
					<span class="unit">мл</span>
				</div>

				<button type="button" class="step" onclick={() => bump(VOL_STEP)} aria-label="Больше на 10 мл">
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
	{/if}
</UiCard>

<style>
	/* ── Шапка: последний приём за сегодня ── */
	:global(.feed-head-note) {
		display: inline-flex;
		align-items: baseline;
		gap: 6px;
		max-width: 40vw;
		overflow: hidden;
		white-space: nowrap;
	}
	:global(.feed-head-strong) {
		font-size: var(--fs-sm);
		font-weight: 800;
		color: var(--text);
	}
	:global(.feed-head-sub) {
		font-size: var(--fs-xs);
		color: var(--dim);
		overflow: hidden;
		text-overflow: ellipsis;
	}

	/* ── Плитки груди ── */
	.sides {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--sp-5);
		margin-top: var(--sp-5);
	}
	.side {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		min-height: 84px;
		padding: var(--sp-4);
		border-radius: var(--r-lg);
		background: var(--card2);
		border: 1px solid var(--border);
		color: var(--text);
		cursor: pointer;
		transition:
			background var(--dur-fast) ease,
			border-color var(--dur-fast) ease;
	}
	.side:active {
		background: var(--card);
	}
	.side.active {
		background: var(--accent-soft);
		border-color: var(--accent);
		color: var(--accent);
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

	/* Бейдж «последняя» в углу плитки */
	.badge {
		position: absolute;
		top: 6px;
		right: 6px;
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 2px 7px;
		border-radius: 999px;
		background: var(--accent);
		color: var(--on-accent);
		font-size: 10px;
		font-weight: 800;
		letter-spacing: 0.02em;
		text-transform: lowercase;
		line-height: 1.4;
	}
	.badge::before {
		content: '';
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: currentColor;
	}

	/* ── Радиокнопки содержимого ── */
	.content-row {
		margin: var(--sp-6) 0 var(--sp-6);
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
	/* Ширина текста не меняется при переключении — только цвет и насыщенность через цвет */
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
		margin-bottom: var(--sp-5);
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
	}
	.step:active {
		background: var(--card2);
	}

	.vol-value {
		display: inline-flex;
		align-items: baseline;
		gap: 3px;
		min-width: 0;
	}
	/* Редактируемое значение: остаётся на месте, только подсвечивается при вводе */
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
