<script>
	/**
	 * ChildHeader — шапка экрана детей с переключателем профиля.
	 *
	 * Нажатие на имя с аватаркой открывает поповер: переключение между детьми,
	 * «Редактировать» и «Добавить ребёнка». Отдельной страницы профиля нет —
	 * всё в одном месте, потому что детей может быть несколько.
	 */
	import UiAvatar from '$lib/svelte/ui/UiAvatar/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiMenu from '$lib/svelte/ui/UiMenu/index.js';
	import { trackerState, uiState } from '$lib/svelte/state/index.js';
	import { ageLabel } from '$lib/js/Format/index.js';

	let {
		noiseOn = false,
		showNoise = true,
		showBell = true,
		bellCount = 0,
		onNoise = null,
		onBell = null
	} = $props();

	const child = $derived(trackerState.activeChild);
	const kids = $derived(trackerState.children);
	const age = $derived(ageLabel(child?.birthDate));
	const multi = $derived(kids.length > 1);

	let open = $state(false);

	const items = $derived([
		...kids
			.filter((k) => k.id !== child?.id)
			.map((k) => ({
				label: k.name,
				meta: 'переключить',
				icon: 'baby',
				onclick: () => trackerState.setActiveChild(k.id)
			})),
		...(multi ? [{ separator: true }] : []),
		{ label: 'Редактировать', icon: 'edit', onclick: () => uiState.openChild(child?.id) },
		{ label: 'Добавить ребёнка', icon: 'plus', onclick: () => uiState.openChild(null) }
	]);
</script>

<header class="app-header">
	<div class="header-row">
		<UiMenu bind:open {items}>
			{#snippet trigger({ toggle })}
				<button class="header-id" onclick={toggle} aria-haspopup="menu" aria-expanded={open}>
					<UiAvatar avatar={child?.avatar} size={44} icon="baby" />
					<div class="header-txt">
						<h1>{child?.name || 'Малыш'}</h1>
						<span class="muted">Возраст: {age}</span>
					</div>
					<UiIcon name="chevron" size={16} />
				</button>
			{/snippet}
		</UiMenu>

		<div class="header-actions">
			{#if showNoise}
				<button class="round" class:on={noiseOn} onclick={() => onNoise?.()} aria-label="Белый шум">
					<UiIcon name="noise" size={20} />
				</button>
			{/if}
			{#if showBell}
				<button class="round" onclick={() => onBell?.()} aria-label="Напоминания">
					<UiIcon name="bell" size={20} />
					{#if bellCount > 0}<span class="badge">{bellCount}</span>{/if}
				</button>
			{/if}
		</div>
	</div>
</header>

<style>
	.app-header {
		padding: var(--sp-6) var(--sp-7) var(--sp-2);
	}
	.header-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--sp-4);
	}
	.header-id {
		display: flex;
		align-items: center;
		gap: var(--sp-5);
		min-width: 0;
		background: transparent;
		border: none;
		padding: 0;
		color: var(--text);
		text-align: left;
		cursor: pointer;
	}
	.header-id :global(svg) {
		color: var(--dim);
		flex-shrink: 0;
	}
	.header-txt {
		min-width: 0;
	}
	h1 {
		font-size: var(--fs-lg);
		font-weight: 700;
		line-height: 1.2;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.header-actions {
		display: flex;
		gap: var(--sp-4);
		flex-shrink: 0;
	}
	.round {
		position: relative;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--card2);
		border: 1px solid var(--border);
		color: var(--dim);
		cursor: pointer;
	}
	.round.on {
		background: var(--accent-soft);
		border-color: var(--accent);
		color: var(--accent);
	}
	.badge {
		position: absolute;
		top: -3px;
		right: -3px;
		min-width: 18px;
		height: 18px;
		padding: 0 4px;
		border-radius: var(--r-pill);
		background: var(--danger);
		color: #fff;
		font-size: 11px;
		font-weight: 700;
		display: grid;
		place-items: center;
	}
</style>
