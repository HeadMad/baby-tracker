<script>
	import { trackerState } from '$lib/svelte/state/index.js';
	import { SleepCard } from '$lib/svelte/features/index.js';
	import { FeedCard } from '$lib/svelte/features/index.js';
	import { DiaperCard } from '$lib/svelte/features/index.js';
	import { BathCard } from '$lib/svelte/features/index.js';
	import { MedsCard } from '$lib/svelte/features/index.js';
	import { SymptomsCard } from '$lib/svelte/features/index.js';

	const modules = $derived(trackerState.modules);
</script>

<div class="page-enter">
	<h2 class="page-title">Ребёнок</h2>

	<SleepCard />
	<FeedCard />
	<DiaperCard />
	{#if modules.bath}<BathCard />{/if}
	{#if modules.medschild}<MedsCard owner="child" />{/if}
	<SymptomsCard />
</div>
