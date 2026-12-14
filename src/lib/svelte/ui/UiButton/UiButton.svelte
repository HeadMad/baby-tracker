<script>
	import UiIcon from '../UiIcon/index.js';

	let {
		variant = 'ghost',
		icon = '',
		block = false,
		small = false,
		disabled = false,
		label = '',
		onclick = () => {},
		children
	} = $props();

	const cls = $derived(['btn', `btn-${variant}`, block && 'btn-block', small && 'btn-sm'].filter(Boolean).join(' '));
</script>

<button class={cls} {disabled} onclick={onclick} aria-label={label || undefined}>
	{#if icon}<UiIcon name={icon} size={small ? 16 : 18} />{/if}
	{#if children}{@render children()}{:else}{label}{/if}
</button>

<style>
	.btn-sm {
		min-height: var(--tap);
		padding: 0 var(--btn-px-md);
		font-size: 13.5px;
		border-radius: 11px;
		gap: var(--sp-3);
	}
	.btn-sm :global(svg) {
		width: 16px;
		height: 16px;
	}
</style>
