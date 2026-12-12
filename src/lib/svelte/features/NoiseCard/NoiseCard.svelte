<script>
	/**
	 * NoiseCard — белый шум как обычная карточка экрана родителей.
	 *
	 * Раньше это был пункт меню «три точки» в шапке: он открывал шторку, а шторка закрывала
	 * пол-экрана ради двух переключателей. Теперь шум живёт там же, где остальные родительские
	 * карточки, и запускается одним нажатием с самого экрана.
	 *
	 * Звук не привязан к странице: движок в NoiseState, поэтому уход в другой раздел
	 * или свёрнутое приложение шум не останавливают.
	 */
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiChip from '$lib/svelte/ui/UiChip/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import { noiseState } from '$lib/svelte/state/index.js';
	import { NOISE_KINDS } from '$lib/js/Db/index.js';
	import { moduleInfo } from '$lib/js/Modules/index.js';

	let { title = 'Белый шум', cardId = '' } = $props();
</script>

<UiCard {title} icon="noise" collapsible {cardId} info={moduleInfo('noise')}>
	{#snippet aside()}
		<span class="state" class:on={noiseState.playing}>{noiseState.playing ? 'играет' : 'выключен'}</span>
	{/snippet}

	<div class="kinds">
		{#each Object.entries(NOISE_KINDS) as [key, meta] (key)}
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
		<p class="hint">Браузер не поддерживает Web Audio — шум недоступен.</p>
	{/if}

	<UiButton
		variant={noiseState.playing ? 'danger' : 'primary'}
		icon={noiseState.playing ? 'stop' : 'play'}
		block
		onclick={() => noiseState.toggle()}
	>
		{noiseState.playing ? 'Выключить' : 'Включить'}
	</UiButton>
</UiCard>

<style>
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
		gap: var(--sp-3);
		margin-bottom: var(--sp-6);
	}
	.vol {
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
		margin-bottom: var(--sp-6);
	}
	.vol input[type='range'] {
		width: 100%;
		height: var(--tap-sm);
		accent-color: var(--accent);
	}
	.hint {
		margin-bottom: var(--sp-5);
	}
</style>
