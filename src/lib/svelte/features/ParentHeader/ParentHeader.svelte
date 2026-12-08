<script>
	/**
	 * ParentHeader — шапка экрана родителей.
	 *
	 * Нажатие на имя открывает поповер: смена активного родителя,
	 * «Редактировать», «Добавить родителя», «Войти/Выйти».
	 * Ролей много (мама, папа, бабушка, няня), поэтому роль — это свойство
	 * профиля, а не отдельная вкладка.
	 */
	import UiAvatar from '$lib/svelte/ui/UiAvatar/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiMenu from '$lib/svelte/ui/UiMenu/index.js';
	import { trackerState, uiState, toastState } from '$lib/svelte/state/index.js';
	import { ROLES } from '$lib/js/Db/index.js';

	let { } = $props();

	const parent = $derived(trackerState.activeParent);
	const all = $derived(trackerState.parents);
	const auth = $derived(trackerState.auth);
	const roleLabel = $derived(ROLES[parent?.role]?.label || 'Родитель');

	let open = $state(false);

	function signOut() {
		trackerState.signOut();
		toastState.push('Вы вышли из аккаунта', 'info');
	}

	const items = $derived([
		...all
			.filter((p) => p.id !== parent?.id)
			.map((p) => ({
				label: p.name,
				meta: ROLES[p.role]?.label || '',
				icon: 'mom',
				onclick: () => trackerState.setActiveParent(p.id)
			})),
		...(all.length > 1 ? [{ separator: true }] : []),
		{ label: 'Редактировать', icon: 'edit', onclick: () => uiState.openParent(parent?.id) },
		{ label: 'Добавить родителя', icon: 'plus', onclick: () => uiState.openParent(null) },
		{ separator: true },
		auth.status === 'signed'
			? { label: 'Выйти', icon: 'x', danger: true, onclick: signOut }
			: { label: 'Войти', icon: 'shield', onclick: () => uiState.openAuth() }
	]);
</script>

<header class="app-header">
	<div class="header-row">
		<UiMenu bind:open {items}>
			{#snippet trigger({ toggle })}
				<button class="header-id" onclick={toggle} aria-haspopup="menu" aria-expanded={open}>
					<UiAvatar avatar={parent?.avatar} size={44} icon="mom" tone="mint" />
					<div class="header-txt">
						<h1>{parent?.name || 'Родитель'}</h1>
						<span class="muted">
							{roleLabel}
							{#if auth.status === 'signed'}
								· синхронизация: {auth.email || 'включена'}
							{:else}
								· локально
							{/if}
						</span>
					</div>
					<UiIcon name="chevron" size={16} />
				</button>
			{/snippet}
		</UiMenu>

		<div class="header-actions">
			{#if auth.status === 'signed'}
				<span class="chip-sync"><UiIcon name="shield" size={14} /> вход</span>
			{:else}
				<button class="round" onclick={() => uiState.openAuth()} aria-label="Войти">
					<UiIcon name="shield" size={19} />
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
	.muted {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		display: block;
	}
	.round {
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
	.chip-sync {
		display: inline-flex;
		align-items: center;
		gap: var(--sp-2);
		font-size: var(--fs-xs);
		font-weight: 600;
		padding: var(--sp-2) var(--sp-4);
		border-radius: var(--r-pill);
		background: var(--accent-soft);
		color: var(--accent);
	}
</style>
