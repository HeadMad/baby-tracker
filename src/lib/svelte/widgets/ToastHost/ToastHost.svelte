<script>
	import { toastState } from '$lib/svelte/state/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';

	const ICON = { ok: 'check', warn: 'warn', info: 'bell' };
</script>

<div class="toasts" role="status" aria-live="polite">
	{#each toastState.items as t (t.id)}
		<div class="toast tone-{t.tone}">
			<UiIcon name={ICON[t.tone] ?? 'bell'} size={16} />
			<span>{t.message}</span>
		</div>
	{/each}
</div>

<style>
	.toasts {
		position: fixed;
		left: 50%;
		transform: translateX(-50%);
		bottom: calc(92px + env(safe-area-inset-bottom));
		z-index: var(--z-toast, 70);
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
		width: min(92vw, 460px);
		pointer-events: none;
	}
	.toast {
		display: flex;
		align-items: center;
		gap: var(--sp-4);
		padding: var(--sp-5) var(--sp-6);
		border-radius: var(--r-lg);
		background: var(--pop-bg);
		border: 1px solid var(--pop-border);
		box-shadow: var(--shadow-pop);
		font-size: var(--fs-md);
		font-weight: 600;
		animation: toastIn 0.18s var(--ease);
	}
	.toast :global(svg) {
		flex-shrink: 0;
	}
	.tone-ok :global(svg) {
		color: var(--accent);
	}
	.tone-warn :global(svg) {
		color: var(--danger);
	}
	.tone-info :global(svg) {
		color: var(--info);
	}
	@keyframes toastIn {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
</style>
