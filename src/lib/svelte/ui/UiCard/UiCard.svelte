<script>
	/**
	 * UiCard — карточка модуля.
	 *
	 * Если у модуля есть настройки, в шапке справа появляется «три точки»:
	 * по нажатию открывается модалка с теми же настройками, что и в аккордеоне
	 * на экране настроек. Так один контракт настроек работает в двух местах.
	 */
	import UiIcon from '../UiIcon/index.js';

	let {
		title = '',
		icon = '',
		action = null,
		flush = false,
		onSettings = null,
		class: className = '',
		children,
		aside
	} = $props();
</script>

<section class="card {flush ? 'card-flush' : ''} {className}">
	{#if title || aside || onSettings}
		<div class="card-head">
			<h2>
				{#if icon}<UiIcon name={icon} />{/if}
				{title}
			</h2>
			<div class="head-right">
				{#if aside}{@render aside()}{/if}
				{#if onSettings}
					<button class="dots" onclick={onSettings} aria-label="Настройки модуля" title="Настройки модуля">
						<UiIcon name="more" size={18} />
					</button>
				{/if}
			</div>
		</div>
	{/if}
	{@render children()}
</section>

<style>
	.head-right {
		display: flex;
		align-items: center;
		gap: var(--sp-4);
		flex-shrink: 0;
	}
	.dots {
		width: 32px;
		height: 32px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: transparent;
		border: none;
		color: var(--dim);
		cursor: pointer;
		transition: background var(--dur-fast) ease;
	}
	.dots:active {
		background: var(--card2);
	}
</style>
