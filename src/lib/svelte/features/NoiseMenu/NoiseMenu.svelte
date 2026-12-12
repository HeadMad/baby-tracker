<script>
	/**
	 * NoiseMenu — белый шум как инструмент шапки.
	 *
	 * Раньше это была карточка на экране родителей (и ещё раньше — шторка из меню
	 * «три точки»). Теперь шум снова стоит справа возле колокольчика: одна круглая
	 * кнопка, под ней компактный поповер — вид, громкость и запуск.
	 *
	 * Звук не привязан ни к попапу, ни к странице: движок живёт в NoiseState,
	 * поэтому закрытие поповера, переход в другой раздел и свёрнутое приложение
	 * шум не останавливают. Точка на кнопке — «играет».
	 */
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiMenu from '$lib/svelte/ui/UiMenu/index.js';
	import UiChip from '$lib/svelte/ui/UiChip/index.js';
	import { noiseState } from '$lib/svelte/state/index.js';
	import { NOISE_KINDS } from '$lib/js/Db/index.js';
	import { TOOLS } from '$lib/js/Tools/index.js';

	let open = $state(false);

	const kinds = $derived(Object.entries(NOISE_KINDS));
</script>

<UiMenu bind:open align="end" wide>
	{#snippet trigger({ toggle })}
		<button
			class="icon-btn"
			onclick={toggle}
			aria-label={TOOLS.noise.label}
			aria-expanded={open}
			title={TOOLS.noise.label}
		>
			<UiIcon name="noise" size={20} />
			{#if noiseState.playing}
				<span class="dot" aria-hidden="true"></span>
			{/if}
		</button>
	{/snippet}

	{#snippet content()}
		<div class="pop">
			<div class="pop-head">
				<strong>Белый шум</strong>
				<span class="state" class:on={noiseState.playing}>
					{noiseState.playing ? 'играет' : 'выключен'}
				</span>
			</div>

			<div class="kinds">
				{#each kinds as [key, meta] (key)}
					<UiChip
						label={meta.label}
						tone={noiseState.kind === key ? 'accent' : 'default'}
						active={noiseState.kind === key}
						full
						onclick={() => noiseState.setKind(key)}
					/>
				{/each}
			</div>

			<label class="vol">
				<span class="muted">Громкость</span>
				<input
					type="range"
					min="0"
					max="1"
					step="0.02"
					value={noiseState.volume}
					oninput={(e) => noiseState.setVolume(e.currentTarget.valueAsNumber)}
					aria-label="Громкость шума"
				/>
			</label>

			{#if !noiseState.supported}
				<p class="hint muted">Браузер не поддерживает Web Audio — шум недоступен.</p>
			{/if}

			<button
				class="run"
				class:on={noiseState.playing}
				onclick={() => noiseState.toggle()}
				type="button"
			>
				<UiIcon name={noiseState.playing ? 'stop' : 'play'} size={16} />
				{noiseState.playing ? 'Выключить' : 'Включить'}
			</button>
		</div>
	{/snippet}
</UiMenu>

<style>
	.dot {
		position: absolute;
		top: 6px;
		right: 6px;
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 2px var(--card2);
	}
	.pop {
		display: flex;
		flex-direction: column;
		gap: var(--sp-4);
	}
	.pop-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: var(--sp-3);
		padding: 0 var(--sp-1);
	}
	.pop-head strong {
		font-size: var(--fs-sm);
		font-weight: 600;
	}
	.state {
		font-size: var(--fs-xs);
		color: var(--dim);
	}
	.state.on {
		color: var(--accent);
		font-weight: 600;
	}
	.kinds {
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
	}
	.vol {
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
		padding: 0 var(--sp-1);
		font-size: var(--fs-sm);
	}
	.vol input[type='range'] {
		width: 100%;
		height: var(--tap-sm);
		accent-color: var(--accent);
	}
	.hint {
		font-size: var(--fs-xs);
		margin: 0 var(--sp-1);
	}
	.run {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--sp-2);
		min-height: var(--tap);
		border: none;
		border-radius: var(--r-md);
		background: var(--accent);
		color: var(--on-accent);
		font-size: var(--fs-md);
		font-weight: 600;
		cursor: pointer;
	}
	.run.on {
		background: var(--danger);
		color: #fff;
	}
</style>
