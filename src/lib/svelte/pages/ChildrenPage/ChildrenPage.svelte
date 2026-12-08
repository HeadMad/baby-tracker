<script>
	/**
	 * ChildrenPage — экран «Дети».
	 *
	 * Состав и порядок карточек задаются раскладкой из настроек: страница ничего
	 * не знает про конкретные модули, она идёт по списку и просит ModuleRenderer.
	 * Перетащили строку в настройках — поменялся порядок здесь.
	 */
	import ChildHeader from '$lib/svelte/features/ChildHeader/index.js';
	import ModuleRenderer from '$lib/svelte/features/ModuleRenderer/index.js';
	import NoiseSheet from '$lib/svelte/widgets/NoiseSheet/index.js';
	import RemindersSheet from '$lib/svelte/widgets/RemindersSheet/index.js';
	import { trackerState, noiseState } from '$lib/svelte/state/index.js';

	let noiseOpen = $state(false);
	let bellOpen = $state(false);

	const modules = $derived(trackerState.pageModules('child'));
	const pending = $derived(trackerState.pendingReminders.length);

	function toggleNoise() {
		noiseOpen = true;
		if (!noiseState.playing) noiseState.play();
	}
</script>

<ChildHeader
	noiseOn={noiseState.playing}
	showNoise={trackerState.modules.noise}
	showBell={trackerState.modules.bell}
	bellCount={pending}
	onNoise={toggleNoise}
	onBell={() => (bellOpen = true)}
/>

<div class="page-enter">
	{#each modules as instance (instance.id)}
		<ModuleRenderer {instance} />
	{/each}

	{#if !modules.length}
		<div class="empty">
			<p class="muted">Все модули выключены. Включите нужные в настройках — экран соберётся сам.</p>
		</div>
	{/if}
</div>

<NoiseSheet bind:open={noiseOpen} />
<RemindersSheet bind:open={bellOpen} />

<style>
	.empty {
		padding: var(--sp-10) var(--sp-6);
		text-align: center;
		line-height: 1.5;
	}
</style>
