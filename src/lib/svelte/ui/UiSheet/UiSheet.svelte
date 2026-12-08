<script>
	import UiIcon from '../UiIcon/index.js';

	let { open = $bindable(false), title = '', description = '', onclose = null, children, footer } = $props();

	function close() {
		open = false;
		onclose?.();
	}

	function onKeydown(e) {
		if (e.key === 'Escape') close();
	}
</script>

<svelte:window onkeydown={onKeydown} />

{#if open}
	<div class="scrim" role="presentation" onclick={close}></div>
	<div class="sheet" role="dialog" aria-modal="true" aria-label={title}>
		<div class="sheet-head">
			<h3>{title}</h3>
			<button class="sheet-x" onclick={close} aria-label="Закрыть">
				<UiIcon name="x" size={20} />
			</button>
		</div>
		{#if description}<p class="hint sheet-desc">{description}</p>{/if}
		<div class="sheet-body">{@render children()}</div>
		{#if footer}<div class="sheet-foot">{@render footer()}</div>{/if}
	</div>
{/if}

<style>
	.scrim {
		position: fixed;
		inset: 0;
		background: var(--scrim);
		z-index: var(--z-modal);
		backdrop-filter: blur(2px);
		animation: fade 0.15s ease;
	}
	.sheet {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: calc(var(--z-modal) + 1);
		max-height: 88vh;
		overflow-y: auto;
		-webkit-overflow-scrolling: touch;
		background: var(--pop-bg);
		border-top: 1px solid var(--pop-border);
		border-radius: 22px 22px 0 0;
		box-shadow: var(--shadow-pop);
		padding: var(--sp-8) var(--sp-8) calc(var(--sp-8) + env(safe-area-inset-bottom));
		animation: slideUp 0.22s var(--ease);
		max-width: 620px;
		margin: 0 auto;
	}
	.sheet-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--sp-5);
		margin-bottom: var(--sp-6);
	}
	.sheet-head h3 {
		font-size: var(--fs-lg);
		font-weight: 700;
	}
	.sheet-x {
		width: 36px;
		height: 36px;
		display: grid;
		place-items: center;
		border-radius: var(--r-pill);
		background: var(--card2);
		color: var(--dim);
	}
	.sheet-desc {
		margin: -8px 0 var(--sp-6);
	}
	.sheet-foot {
		margin-top: var(--sp-6);
		display: flex;
		flex-direction: column;
		gap: var(--sp-5);
	}
	@keyframes slideUp {
		from {
			transform: translateY(24px);
			opacity: 0;
		}
		to {
			transform: none;
			opacity: 1;
		}
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
</style>
