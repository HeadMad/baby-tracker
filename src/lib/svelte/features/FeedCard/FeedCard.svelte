<script>
	/**
	 * FeedCard — модуль «Кормление».
	 *
	 * Грудь: два таймера по сторонам. Настройка модуля «Кормить двумя одновременно»
	 * выключена (по умолчанию) — старт одной стороны закрывает вторую.
	 *
	 * Бутылочка: сверху содержимое (грудное молоко / смесь), ниже одна строка —
	 * быстрые объёмы 60/90/120, шаг ±10, текущее значение (по нажатию вводится
	 * руками) и сброс иконкой. Сохранение отдельной кнопкой.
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

	/** Настройки этой карточки: dual — «Кормить двумя одновременно» */
	const settings = $derived(trackerState.moduleSettings(cardId));
	const dual = $derived(!!settings.dual);

	const left = $derived(trackerState.breastActive('left'));
	const right = $derived(trackerState.breastActive('right'));

	/** Время последнего законченного кормления этой грудью */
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

	/* ── Объём бутылочки ─────────────────────────────────────────── */

	/** ввод цифр руками: показываем input вместо значения */
	let editingVolume = $state(false);
	let volumeDraft = $state('90');
	let volumeInput = $state(null);

	const clamp = (v) => Math.min(VOL_MAX, Math.max(VOL_MIN, Math.round(Number(v) || 0)));

	function bump(delta) {
		volume = clamp(volume + delta);
	}

	/** Пресет объёма */
	function setVolume(v) {
		volume = clamp(v);
	}

	/** Сброс — возврат к значению по умолчанию: ноль сохранять бессмысленно */
	function resetVolume() {
		volume = 90;
		editingVolume = false;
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
				? 'Можно вести обе груди одновременно — таймеры идут независимо.'
				: 'Начало кормления одной грудью останавливает таймер второй.'}
		</p>
	{:else}
		<div class="content-row">
			<UiSegmented
				bind:value={content}
				ariaLabel="Содержимое бутылочки"
				options={[
					{ value: 'milk', label: 'Грудное молоко' },
					{ value: 'formula', label: 'Смесь' }
				]}
			/>
		</div>

		<div class="vol-row">
			{#each [60, 90, 120] as preset (preset)}
				<button type="button" class="preset" class:on={volume === preset} onclick={() => setVolume(preset)} aria-label="{preset} мл">
					{preset}
				</button>
			{/each}

			<button type="button" class="step" onclick={() => bump(-VOL_STEP)} aria-label="Меньше на 10 мл">
				<UiIcon name="minus" size={16} />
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
				<button type="button" class="vol" onclick={startVolumeEdit} aria-label="Ввести объём вручную">
					<span class="num">{volume}</span>
					<span class="unit">мл</span>
				</button>
			{/if}

			<button type="button" class="step" onclick={() => bump(VOL_STEP)} aria-label="Больше на 10 мл">
				<UiIcon name="plus" size={16} />
			</button>

			<button type="button" class="reset" onclick={resetVolume} aria-label="Сбросить объём">
				<UiIcon name="reset" size={16} />
			</button>

			<UiButton variant="primary" icon="check" small onclick={saveBottle} label="Сохранить кормление" />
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
	}
	.side.active {
		background: var(--accent-soft);
		border-color: var(--accent);
	}
	.side-label {
		font-size: var(--fs-sm);
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.6px;
		color: var(--dim);
	}
	.side.active .side-label {
		color: var(--accent);
	}
	.side-time {
		font-size: var(--fs-md);
		font-weight: 700;
	}
	.side-note {
		font-size: var(--fs-xs);
		color: var(--dim);
		text-align: center;
	}
	.content-row {
		margin: var(--sp-6) 0 var(--sp-5);
	}
	/* Объём — одна строка: быстрые значения, шаг, значение, сброс */
	.vol-row {
		display: flex;
		align-items: center;
		gap: var(--sp-2);
		margin-bottom: var(--sp-5);
	}
	.preset {
		flex: 1 1 0;
		min-width: 0;
		min-height: var(--tap);
		border-radius: var(--r-sm);
		background: var(--card2);
		border: 1px solid var(--border);
		font-size: var(--fs-sm);
		font-weight: 700;
		color: var(--text);
		padding: 0;
	}
	.preset.on {
		border-color: var(--accent);
		color: var(--accent);
		background: var(--accent-soft);
	}
	.step,
	.reset {
		width: 30px;
		height: var(--tap);
		flex-shrink: 0;
		display: grid;
		place-items: center;
		border-radius: var(--r-sm);
		background: var(--card2);
		border: 1px solid var(--border);
		color: var(--text);
		padding: 0;
	}
	.reset {
		color: var(--dim);
	}
	/* Текущее значение: нажимается и превращается в поле ввода */
	.vol {
		min-width: 56px;
		height: var(--tap);
		flex-shrink: 0;
		display: flex;
		align-items: baseline;
		justify-content: center;
		gap: 2px;
		border-radius: var(--r-sm);
		background: transparent;
		border: 1px dashed var(--border);
		color: var(--text);
		padding: 0 var(--sp-2);
	}
	.vol .num {
		font-size: var(--fs-md);
		font-weight: 700;
	}
	.vol .unit {
		font-size: var(--fs-xs);
		color: var(--dim);
	}
	.vol-input {
		width: 56px;
		height: var(--tap);
		flex-shrink: 0;
		text-align: center;
		font-size: var(--fs-md);
		font-weight: 700;
		padding: 0 var(--sp-2);
		border-radius: var(--r-sm);
		background: var(--card2);
		border: 1px solid var(--accent);
		color: var(--text);
	}
	/* Сохранение живёт в той же строке: подписи нет, только галочка */
	.vol-row :global(.btn-secondary),
	.vol-row :global(.btn-primary) {
		flex-shrink: 0;
		width: var(--tap);
		min-width: var(--tap);
		padding: 0;
	}
</style>
