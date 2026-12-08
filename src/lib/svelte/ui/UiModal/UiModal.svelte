<script>
	/**
	 * UiModal — модальное окно по центру экрана.
	 *
	 * Отличие от UiSheet: шторка снизу — для выбора и быстрых действий,
	 * модалка — для форм (профиль ребёнка, родителя, вход, настройки модуля).
	 * Закрывается по фону, по кнопке и по Esc.
	 */
	import UiIcon from '../UiIcon/index.js';

	let {
		open = $bindable(false),
		title = '',
		description = '',
		wide = false,
		onclose = null,
		children,
		footer = null
	} = $props();

	function close() {
		open = false;
		onclose?.();
	}

	function onKey(e) {
		if (e.key === 'Escape' && open) close();
	}

	$effect(() => {
		if (!open) return;
		const prev = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		window.addEventListener('keydown', onKey);
		return () => {
			document.body.style.overflow = prev;
			window.removeEventListener('keydown', onKey);
		};
	});
</script>

{#if open}
	<div class="backdrop" onclick={close} role="presentation">
		<div
			class="modal"
			class:wide
			role="dialog"
			aria-modal="true"
			aria-label={title}
			onclick={(e) => e.stopPropagation()}
		>
			<header class="modal-head">
				<div>
					<h2>{title}</h2>
					{#if description}<p class="muted">{description}</p>{/if}
				</div>
				<button class="x" onclick={close} aria-label="Закрыть">
					<UiIcon name="x" size={18} />
				</button>
			</header>

			<div class="modal-body">
				{@render children()}
			</div>

			{#if footer}
				<footer class="modal-foot">{@render footer()}</footer>
			{/if}
		</div>
	</div>
{/if}

<style>
	.backdrop {
		position: fixed;
		inset: 0;
		z-index: 60;
		background: color-mix(in srgb, #000 58%, transparent);
		backdrop-filter: blur(3px);
		display: grid;
		place-items: center;
		padding: var(--sp-8);
		animation: fade var(--dur-fast) ease;
	}
	.modal {
		width: 100%;
		max-width: 420px;
		max-height: min(86vh, 720px);
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: var(--r-xl);
		box-shadow: 0 24px 60px rgb(0 0 0 / 0.35);
		display: flex;
		flex-direction: column;
		animation: pop var(--dur-base) cubic-bezier(0.2, 0.9, 0.3, 1.1);
		overflow: hidden;
	}
	.modal.wide {
		max-width: 480px;
	}
	.modal-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--sp-5);
		padding: var(--sp-8) var(--sp-8) var(--sp-6);
		border-bottom: 1px solid var(--border);
	}
	h2 {
		font-size: var(--fs-lg);
		font-weight: 700;
		line-height: var(--lh-tight);
	}
	.modal-head p {
		margin-top: var(--sp-2);
		line-height: 1.4;
	}
	.x {
		width: 34px;
		height: 34px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--card2);
		border: none;
		color: var(--dim);
		flex-shrink: 0;
		cursor: pointer;
	}
	.modal-body {
		padding: var(--sp-8);
		overflow-y: auto;
	}
	.modal-foot {
		padding: var(--sp-6) var(--sp-8) var(--sp-8);
		border-top: 1px solid var(--border);
		display: flex;
		gap: var(--sp-5);
	}
	.modal-foot :global(.btn) {
		flex: 1;
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
	@keyframes pop {
		from {
			opacity: 0;
			transform: translateY(14px) scale(0.97);
		}
	}
</style>
