<script>
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import { ageLabel } from '$lib/js/Format/index.js';

	let { name = 'Малыш', birthDate = null, noiseOn = false, showNoise = true, showBell = true, bellCount = 0, onNoise = null, onBell = null } = $props();

	const age = $derived(ageLabel(birthDate));
</script>

<header class="app-header">
	<div class="header-row">
		<div class="header-id">
			<div class="avatar"><UiIcon name="baby" size={22} /></div>
			<div class="header-txt">
				<h1>{name}</h1>
				<span class="muted">Возраст: {age}</span>
			</div>
		</div>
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
	}
	.avatar {
		width: 44px;
		height: 44px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--accent-soft);
		color: var(--accent);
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
