<script>
	import { toastState } from '$lib/svelte/state/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';

	const ICON = { ok: 'check', warn: 'warn', info: 'bell' };

	/* Кнопка тоста сначала снимает сам тост, потом делает дело: иначе «Отмена» могла бы
	   сработать дважды — второй раз уже после того, как запись удалена */
	function act(t) {
		const action = t.action;
		toastState.dismiss(t.id);
		action?.onclick?.();
	}
</script>

<div class="toasts" role="status" aria-live="polite">
	{#each toastState.items as t (t.id)}
		<div class="toast tone-{t.tone}">
			<UiIcon name={ICON[t.tone] ?? 'bell'} size={16} />
			<span class="txt">{t.message}</span>
			{#if t.action}
				<button class="act" type="button" onclick={() => act(t)}>{t.action.label}</button>
			{/if}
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
	/* Кнопки внутри тоста единственные кликабельные — сам контейнер пропускает тапы */
	.act {
		pointer-events: auto;
		margin-left: auto;
		flex-shrink: 0;
		min-height: 32px;
		padding: 0 var(--sp-5);
		border-radius: var(--r-sm);
		border: 1px solid var(--pop-border);
		background: transparent;
		color: var(--accent);
		font-size: var(--fs-sm);
		font-weight: 700;
		cursor: pointer;
	}
	.act:active {
		background: var(--card2);
	}
	.txt {
		min-width: 0;
		overflow-wrap: anywhere;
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
