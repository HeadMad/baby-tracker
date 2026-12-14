<script>
	import { page } from '$app/state';
	import { base } from '$app/paths';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';

	/**
	 * Значки на иконках: `badges[tab] = число` — счётчик непрочитанного,
	 * `badges[tab] = true` — просто красная точка (есть что-то важное, но считать нечего:
	 * так помечаются настройки, когда внутри ждёт карточка обновления).
	 */
	let { badges = {} } = $props();

	const tabs = [
		{ href: `${base}/`, value: 'child', label: 'Дети', icon: 'baby' },
		{ href: `${base}/parent/`, value: 'parent', label: 'Родители', icon: 'mom' },
		{ href: `${base}/diary/`, value: 'diary', label: 'Дневник', icon: 'book' },
		{ href: `${base}/settings/`, value: 'settings', label: 'Настройки', icon: 'sliders' }
	];

	/** Активный раздел определяем по пути: '/', '/parent/', '/diary/', '/settings/'.
	   Подстраницы настроек (/settings/children/, /settings/tools/) держат свой таб активным */
	function isActive(href) {
		const path = page.url.pathname.replace(/\/+$/, '') || '/';
		const target = href.replace(/\/+$/, '') || '/';
		if (path === target) return true;
		return target !== '/' && path.startsWith(`${target}/`);
	}
</script>

<nav class="tabbar" aria-label="Разделы">
	<div class="tabbar-inner">
		{#each tabs as tab (tab.value)}
			{@const active = isActive(tab.href)}
			<a
				class="tab"
				class:active
				href={tab.href}
				aria-current={active ? 'page' : undefined}
				data-sveltekit-preload-data="hover"
			>
				<UiIcon name={tab.icon} size={23} />
				<span>{tab.label}</span>
				{#if badges[tab.value] === true}
					<em class="dot flag" aria-label="Есть важное"></em>
				{:else if badges[tab.value] > 0}
					<em class="dot">{badges[tab.value]}</em>
				{/if}
			</a>
		{/each}
	</div>
</nav>

<style>
	.tabbar {
		position: fixed;
		bottom: 0;
		left: 0;
		right: 0;
		z-index: var(--z-tabbar);
		background: var(--tabbar);
		backdrop-filter: blur(14px);
		-webkit-backdrop-filter: blur(14px);
		border-top: 1px solid var(--border);
		padding: var(--sp-3) var(--sp-4) calc(var(--sp-4) + var(--safe-bottom));
	}
	.tabbar-inner {
		display: flex;
		max-width: var(--app-max);
		margin: 0 auto;
	}
	.tab {
		position: relative;
		flex: 1;
		min-height: 52px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 3px;
		color: var(--dim);
		font-size: var(--fs-xs);
		font-weight: 600;
		border-radius: var(--r-sm);
		text-decoration: none;
		-webkit-tap-highlight-color: transparent;
	}
	.tab.active {
		color: var(--accent);
	}
	.dot {
		position: absolute;
		top: 4px;
		right: 50%;
		transform: translateX(20px);
		min-width: 16px;
		height: 16px;
		padding: 0 4px;
		border-radius: var(--r-pill);
		background: var(--danger);
		color: #fff;
		font-size: 10px;
		font-weight: 700;
		font-style: normal;
		display: grid;
		place-items: center;
	}
	/* Точка без числа: тот же угол, но меньше — иначе она читается как «один» */
	.dot.flag {
		width: 9px;
		height: 9px;
		min-width: 9px;
		padding: 0;
		transform: translateX(16px);
	}
</style>
