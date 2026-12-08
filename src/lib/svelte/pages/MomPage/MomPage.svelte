<script>
	import { trackerState } from '$lib/svelte/state/index.js';
	import { MealsCard } from '$lib/svelte/features/index.js';
	import { WaterCard } from '$lib/svelte/features/index.js';
	import { MedsCard } from '$lib/svelte/features/index.js';
	import { NotesCard } from '$lib/svelte/features/index.js';

	const modules = $derived(trackerState.modules);
</script>

<div class="page-enter">
	<h2 class="page-title">Мама</h2>
	<p class="lead muted">Питание, вода, лекарства и заметки. Всё это подтягивается в ленту дневника — так проще найти триггеры.</p>

	<MealsCard />
	{#if modules.water}<WaterCard />{/if}
	{#if modules.medsmom}<MedsCard owner="mom" />{/if}
	{#if modules.notes}<NotesCard />{/if}
</div>

<style>
	.lead {
		margin: calc(var(--sp-1) * -1) var(--sp-1) var(--sp-6);
		line-height: 1.5;
	}
</style>
