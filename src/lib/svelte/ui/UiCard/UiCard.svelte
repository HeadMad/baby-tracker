<script>
	/**
	 * UiCard — карточка модуля.
	 *
	 * В правом углу шапки — стрелка: сворачивает тело карточки, чтобы длинный
	 * список модулей не занимал весь экран. Тело прячется через hidden, а не
	 * через `{#if}`: свёрнутая карточка сохраняет состояние формы — набранный
	 * объём бутылочки и выбранный сегмент не теряются.
	 *
	 * Настроек в шапке больше нет: они живут в одном месте — на экране настроек,
	 * где виден весь список модулей, их порядок и включённость.
	 */
	import UiIcon from '../UiIcon/index.js';

	let {
		title = '',
		icon = '',
		flush = false,
		class: className = '',
		children,
		aside
	} = $props();

	let collapsed = $state(false);
</script>

<section class="card {flush ? 'card-flush' : ''} {className}" class:collapsed>
	<div class="card-head">
		<h2>
			{#if icon}<UiIcon name={icon} />{/if}
			{title}
		</h2>
		<div class="head-right">
			{#if aside}{@render aside()}{/if}
			<button
				class="fold"
				onclick={() => (collapsed = !collapsed)}
				aria-expanded={!collapsed}
				aria-label={collapsed ? 'Развернуть блок' : 'Свернуть блок'}
				title={collapsed ? 'Развернуть блок' : 'Свернуть блок'}
				type="button"
			>
				<UiIcon name="chevronDown" size={18} />
			</button>
		</div>
	</div>
	<div class="card-body" hidden={collapsed}>
		{@render children()}
	</div>
</section>

<style>
	.head-right {
		display: flex;
		align-items: center;
		gap: var(--sp-4);
		flex-shrink: 0;
	}
	.fold {
		width: 32px;
		height: 32px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: transparent;
		border: none;
		color: var(--dim);
		cursor: pointer;
		/* развёрнуто — стрелка смотрит вверх: клик свернёт блок */
		transform: rotate(180deg);
		transition:
			transform var(--dur-base) var(--ease),
			background var(--dur-fast) ease;
	}
	.collapsed .fold {
		transform: none;
	}
	.fold:active {
		background: var(--card2);
	}
	/* у свёрнутой карточки шапка последняя — нижний отступ не нужен */
	.collapsed .card-head {
		margin-bottom: 0;
	}
</style>
