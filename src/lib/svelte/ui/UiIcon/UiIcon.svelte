<script>
	import { ICONS } from '$lib/js/Icons/index.js';

	let { name = 'baby', size = 18, stroke = 2, class: className = '' } = $props();

	const inner = $derived(ICONS[name] ?? ICONS.baby);
</script>

<svg
	xmlns="http://www.w3.org/2000/svg"
	viewBox="0 0 24 24"
	width={size}
	height={size}
	fill="none"
	stroke="currentColor"
	stroke-width={stroke}
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
	class={className}
><g>{@html inner}</g></svg>

<style>
	svg {
		display: block;
		flex-shrink: 0;
	}
</style>
