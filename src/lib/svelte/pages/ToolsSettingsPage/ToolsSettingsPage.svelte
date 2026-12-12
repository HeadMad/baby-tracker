<script>
	/**
	 * ToolsSettingsPage — инструменты шапки: белый шум и колокольчик.
	 *
	 * Строки здесь — кнопки в шапке справа от действия страницы. Порядок строк (сверху вниз)
	 * задаёт порядок кнопок слева направо. Шапка одна на все экраны, поэтому порядок тоже один.
	 *
	 * Перетаскивание то же, что у модулей: тянем за ручку, массив переставляется на месте,
	 * `animate:flip` довозит остальные строки. Настройки пишутся сразу — шапка меняется на глазах.
	 */
	import { flip } from 'svelte/animate';
	import { goto } from '$app/navigation';
	import { base } from '$app/paths';
	import AppHeader from '$lib/svelte/features/AppHeader/index.js';
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import { trackerState } from '$lib/svelte/state/index.js';
	import { TOOLS } from '$lib/js/Tools/index.js';

	const toolsOrder = $derived(trackerState.toolsOrder);
	let toolsEl = $state(null);
	let dragKey = $state(null);

	function grab(e, key) {
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		e.preventDefault();
		dragKey = key;
		e.currentTarget.setPointerCapture?.(e.pointerId);
	}

	function move(e) {
		if (!dragKey || !toolsEl) return;
		const slots = Array.from(toolsEl.children);
		if (!slots.length) return;
		let target = 0;
		for (const el of slots) {
			const r = el.getBoundingClientRect();
			if (r.top + r.height / 2 < e.clientY) target++;
		}
		target = Math.max(0, Math.min(slots.length - 1, target));
		const cur = toolsOrder.indexOf(dragKey);
		if (target === cur) return;
		const next = [...toolsOrder];
		next.splice(cur, 1);
		next.splice(target, 0, dragKey);
		trackerState.reorderTools(next);
	}

	function end() {
		dragKey = null;
	}

	/** Назад — в меню настроек; шапка одна на все страницы, стрелка та же */
	function back() {
		goto(`${base}/settings/`);
	}
</script>

<AppHeader title="Инструменты" subtitle="Кнопки в шапке" {back} />

<div class="page-enter">
	<UiCard title="Порядок в шапке" icon="sliders">
		<div class="tools" bind:this={toolsEl}>
			{#each toolsOrder as key (key)}
				<div class="t-row" class:dragging={dragKey === key} animate:flip={{ duration: 180 }}>
					<span class="t-icon"><UiIcon name={TOOLS[key].icon} size={17} /></span>
					<span class="t-txt">
						<strong>{TOOLS[key].label}</strong>
						<span class="muted">{TOOLS[key].hint}</span>
					</span>
					<button
						class="t-grip"
						onpointerdown={(e) => grab(e, key)}
						onpointermove={move}
						onpointerup={end}
						onpointercancel={end}
						aria-label="Перетащить инструмент"
						type="button"
					>
						<UiIcon name="grip" size={16} />
					</button>
				</div>
			{/each}
		</div>
		<p class="hint">
			Сверху вниз — слева направо: так кнопки и встанут рядом с действием страницы. Порядок общий для всех
			экранов: шапка одна. Колокольчик не выключается — он есть всегда.
		</p>
	</UiCard>
</div>

<style>
	.tools {
		display: flex;
		flex-direction: column;
	}
	.t-row {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		padding: var(--sp-3) 0;
		min-height: 48px;
	}
	.t-row.dragging {
		z-index: 4;
		border-radius: var(--r-md);
		background: var(--card2);
		box-shadow: 0 12px 28px rgb(0 0 0 / 0.3);
	}
	.t-icon {
		width: 32px;
		height: 32px;
		border-radius: var(--r-sm);
		display: grid;
		place-items: center;
		background: var(--card2);
		color: var(--dim);
		flex-shrink: 0;
	}
	.t-txt {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.t-txt strong {
		font-size: var(--fs-md);
		font-weight: 600;
	}
	.t-txt .muted {
		font-size: var(--fs-sm);
	}
	.t-grip {
		width: 28px;
		height: 32px;
		display: grid;
		place-items: center;
		border: none;
		background: transparent;
		color: var(--dim);
		opacity: 0.55;
		cursor: grab;
		touch-action: none;
		flex-shrink: 0;
		border-radius: var(--r-sm);
	}
	.t-grip:active {
		cursor: grabbing;
		background: var(--card2);
	}
	.page-enter {
		display: flex;
		flex-direction: column;
		gap: var(--sp-6);
		padding-bottom: var(--sp-12);
	}
	.hint {
		font-size: var(--fs-sm);
		line-height: var(--lh-relaxed);
		color: var(--dim);
		margin: var(--sp-4) 0 0;
	}
</style>
