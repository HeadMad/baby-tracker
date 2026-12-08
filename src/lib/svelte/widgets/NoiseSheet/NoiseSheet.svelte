<script>
	import UiSheet from '$lib/svelte/ui/UiSheet/index.js';
	import UiChip from '$lib/svelte/ui/UiChip/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import { noiseState } from '$lib/svelte/state/index.js';
	import { NOISE_KINDS } from '$lib/js/Db/index.js';

	let { open = $bindable(false) } = $props();

	function choose(key) {
		noiseState.setKind(key);
	}
</script>

<UiSheet bind:open title="Белый шум" description="Непрерывный шум маскирует бытовые звуки и помогает малышу заснуть. Звук продолжает играть при свёрнутом приложении.">
	<div class="kinds">
		{#each Object.entries(NOISE_KINDS) as [key, meta] (key)}
			<UiChip
				label={meta.label}
				tone={noiseState.kind === key ? 'accent' : 'default'}
				active={noiseState.kind === key}
				full
				onclick={() => choose(key)}
			/>
		{/each}
	</div>

	<div class="vol">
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
	</div>

	{#if !noiseState.supported}
		<p class="hint">Браузер не поддерживает Web Audio — шум недоступен.</p>
	{/if}

	{#snippet footer()}
		<UiButton
			variant={noiseState.playing ? 'danger' : 'primary'}
			icon={noiseState.playing ? 'stop' : 'play'}
			block
			onclick={() => noiseState.toggle()}
		>
			{noiseState.playing ? 'Выключить' : 'Включить'}
		</UiButton>
	{/snippet}
</UiSheet>

<style>
	.kinds {
		display: flex;
		flex-direction: column;
		gap: var(--sp-4);
		margin-bottom: var(--sp-6);
	}
	.vol {
		display: flex;
		flex-direction: column;
		gap: var(--sp-4);
	}
	.vol input[type='range'] {
		width: 100%;
		height: var(--tap-sm);
		accent-color: var(--accent);
	}
</style>
