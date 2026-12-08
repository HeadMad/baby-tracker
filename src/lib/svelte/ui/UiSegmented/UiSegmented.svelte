<script>
	import UiIcon from '../UiIcon/index.js';

	/** @type {{options: Array<{value: string, label: string, icon?: string}>, value?: string}} */
	let { options = [], value = $bindable(), ariaLabel = 'Переключатель' } = $props();
</script>

<div class="seg" role="tablist" aria-label={ariaLabel}>
	{#each options as opt (opt.value)}
		<button
			role="tab"
			class:active={value === opt.value}
			aria-selected={value === opt.value}
			onclick={() => (value = opt.value)}
		>
			{#if opt.icon}<UiIcon name={opt.icon} size={16} />{/if}
			{opt.label}
		</button>
	{/each}
</div>
