<script>
	import UiIcon from '../UiIcon/index.js';

	let {
		title = '',
		icon = '',
		action = null,
		flush = false,
		class: className = '',
		children,
		aside
	} = $props();
</script>

<section class="card {flush ? 'card-flush' : ''} {className}">
	{#if title || aside}
		<div class="card-head">
			<h2>
				{#if icon}<UiIcon name={icon} />{/if}
				{title}
			</h2>
			{#if aside}{@render aside()}{/if}
		</div>
	{/if}
	{@render children()}
</section>
