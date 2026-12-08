<script>
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiSegmented from '$lib/svelte/ui/UiSegmented/index.js';
	import UiTimer from '$lib/svelte/ui/UiTimer/index.js';
	import UiStepper from '$lib/svelte/ui/UiStepper/index.js';
	import { trackerState, toastState } from '$lib/svelte/state/index.js';
	import { fmtT } from '$lib/js/Date/index.js';

	let { title = 'Кормление', onSettings = null } = $props();

	let mode = $state('breast');
	let volume = $state(90);
	let content = $state('milk');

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
		trackerState.breastToggle(side);
		toastState.push(wasActive ? 'Кормление сохранено' : `Грудь ${side === 'left' ? 'левая' : 'правая'} — таймер пошёл`, 'ok');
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

<UiCard title={title} icon="breast" {onSettings}>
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
			Таймеры считаются от метки начала — не собьются при сворачивании браузера. Нажмите на грудь
			ещё раз, чтобы закончить кормление.
		</p>
	{:else}
		<UiStepper bind:value={volume} min={0} max={400} step={10} unit="мл" />
		<div class="presets">
			{#each [60, 90, 120, 150] as preset (preset)}
				<button class="preset" class:on={volume === preset} onclick={() => (volume = preset)}>{preset}</button>
			{/each}
			<button class="preset reset" onclick={() => (volume = 0)}>сбросить</button>
		</div>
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
		<UiButton variant="primary" icon="check" block small onclick={saveBottle}>Сохранить кормление</UiButton>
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
	.presets {
		display: flex;
		gap: var(--sp-3);
		margin: var(--sp-6) 0;
		flex-wrap: wrap;
	}
	.preset {
		flex: 1;
		min-width: 52px;
		min-height: var(--tap);
		border-radius: var(--r-sm);
		background: var(--card2);
		border: 1px solid var(--border);
		font-size: var(--fs-sm);
		font-weight: 700;
		color: var(--text);
	}
	.preset.on {
		border-color: var(--accent);
		color: var(--accent);
		background: var(--accent-soft);
	}
	.preset.reset {
		color: var(--dim);
		font-weight: 600;
	}
	.content-row {
		margin-bottom: var(--sp-2);
	}
</style>
