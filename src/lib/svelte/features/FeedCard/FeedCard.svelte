<script>
	/**
	 * FeedCard — модуль «Кормление».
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
	const VOL_MAX = 400;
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
	const lastBottle = $derived(
		trackerState.db.feedings.filter((f) => f.mode === 'bottle').sort((a, b) => new Date(b.start) - new Date(a.start))[0] || null
	);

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

	let editingVolume = $state(false);
	let volumeDraft = $state('90');
	let volumeInput = $state(null);

	const clamp = (v) => Math.min(VOL_MAX, Math.max(VOL_MIN, Math.round(Number(v) || 0)));

	function bump(delta) {
		volume = clamp(volume + delta);
	}

	function setVolume(v) {
		volume = clamp(v);
	}

	function startVolumeEdit() {
		volumeDraft = String(volume);
		editingVolume = true;
		requestAnimationFrame(() => {
			volumeInput?.focus();
			volumeInput?.select();
		});
	}

	function commitVolume() {
		if (!editingVolume) return;
		volume = clamp(volumeDraft);
		editingVolume = false;
	}

	function onVolumeKey(e) {
		if (e.key === 'Enter') {
			e.preventDefault();
			commitVolume();
		} else if (e.key === 'Escape') {
			editingVolume = false;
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
		<p class="hint">
			{dual
				? 'Можно вести обе груди одновременно — таймеры работают независимо.'
				: 'Старт одной груди автоматически останавливает вторую.'}
		</p>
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
			<!-- Левая половина: степпер минус + значение + степпер плюс -->
			<div class="vol-control">
				<button type="button" class="step" onclick={() => bump(-VOL_STEP)} aria-label="Меньше на 10 мл">
					<UiIcon name="minus" size={18} />
				</button>

				{#if editingVolume}
					<input
						class="vol-input mono"
						type="number"
						inputmode="numeric"
						min={VOL_MIN}
						max={VOL_MAX}
						bind:this={volumeInput}
						bind:value={volumeDraft}
						onblur={commitVolume}
						onkeydown={onVolumeKey}
						aria-label="Объём в миллилитрах"
					/>
				{:else}
					<button type="button" class="vol-display" onclick={startVolumeEdit} aria-label="Ввести объём вручную">
						<span class="num">{volume}</span>
						<span class="unit">мл</span>
					</button>
				{/if}

				<button type="button" class="step" onclick={() => bump(VOL_STEP)} aria-label="Больше на 10 мл">
					<UiIcon name="plus" size={18} />
				</button>
			</div>

			<!-- Правая половина: кнопки пресетов 60, 90, 120 (ровно по половине строки, без кнопки сброса) -->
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

		{#if lastBottle}
			<p class="hint">
				Последняя бутылочка: {fmtT(lastBottle.start)} · {lastBottle.volume} мл ·
				{lastBottle.content === 'formula' ? 'смесь' : 'грудное молоко'}
			</p>
		{/if}
	{/if}
</UiCard>

<style>
	.sides {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--sp-5);
		margin-top: var(--sp-6);
	}
	.side {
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
	.content-row {
		margin-top: var(--sp-6);
		margin-bottom: var(--sp-5);
	}

	/* ── Радиокнопки содержимого: одна строка ── */
	.radio-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--sp-3) var(--sp-6);
	}
	.radio {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: var(--sp-2);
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
		font-weight: 700;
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
		background: var(--card2);
		border: 1px solid var(--border);
		border-radius: var(--r-lg);
		padding: var(--sp-2) var(--sp-3);
		min-height: 52px;
	}
	.step {
		width: 36px;
		height: 36px;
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
	/* Крупное значение без подложки инпута, но кликабельное */
	.vol-display {
		background: transparent;
		border: none;
		display: flex;
		align-items: baseline;
		gap: 3px;
		cursor: pointer;
		padding: 0 var(--sp-2);
		color: var(--text);
	}
	.vol-display .num {
		font-size: 24px;
		font-weight: 800;
		line-height: 1;
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
	}
	.vol-display .unit {
		font-size: var(--fs-xs);
		color: var(--dim);
		font-weight: 600;
	}
	.vol-input {
		width: 72px;
		text-align: center;
		background: var(--card);
		border: 1px solid var(--accent);
		border-radius: var(--r-md);
		font-size: 22px;
		font-weight: 700;
		padding: 4px;
		color: var(--text);
	}
	.vol-input:focus {
		outline: none;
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
	.save-row {
		margin-bottom: var(--sp-5);
	}
	.save-row :global(.btn) {
		min-height: var(--tap);
		font-size: var(--fs-md);
	}
</style>
