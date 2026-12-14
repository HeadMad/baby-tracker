<script>
	/**
	 * ModuleRow — строка модуля на экране настроек.
	 *
	 * Слева ручка перетаскивания (если включена сортировка), затем иконка, название и
	 * спойлер настроек, а справа — переключатель вкл/выкл.
	 *
	 * `lift` — на сколько пикселей строка приподнята над своим местом в списке, пока её тащат.
	 */
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiSwitch from '$lib/svelte/ui/UiSwitch/index.js';
	import ModuleSettingsForm from '../ModuleSettingsForm/index.js';
	import { MODULE_TYPES, hasSettings } from '$lib/js/Modules/index.js';

	let {
		instance,
		onToggle = null,
		onRemove = null,
		onGrab = null,
		dragging = false,
		lift = 0,
		canRemove = true,
		sortingEnabled = false
	} = $props();

	let expanded = $state(false);

	export function collapse() {
		expanded = false;
	}

	const meta = $derived(MODULE_TYPES[instance.type]);
	const label = $derived(instance.settings?.title || instance.title || meta?.label || instance.type);
	const icon = $derived(instance.settings?.icon || instance.icon || meta?.icon || 'sliders');
	const configurable = $derived(hasSettings(instance));
	const shift = $derived(lift ? `transform: translateY(${lift}px)` : '');

	function toggleSpoiler() {
		if (!configurable) return;
		expanded = !expanded;
	}
</script>

<div class="mod" class:off={!instance.enabled} class:dragging style={shift}>
	<div class="row">
		{#if sortingEnabled}
			<button
				class="grip"
				onpointerdown={(e) => onGrab?.(e, instance.id)}
				aria-label="Перетащить модуль"
				type="button"
			>
				<UiIcon name="grip" size={16} />
			</button>
		{/if}

		<span class="mod-icon"><UiIcon name={icon} size={17} /></span>

		<button class="mod-label" onclick={toggleSpoiler} aria-expanded={expanded} type="button">
			<span class="txt">{label}</span>
			{#if meta?.generic}<em>конструктор</em>{/if}
		</button>

		{#if configurable}
			<button
				class="caret"
				class:open={expanded}
				onclick={toggleSpoiler}
				aria-expanded={expanded}
				aria-label="Настройки модуля"
				type="button"
			>
				<UiIcon name="chevronDown" size={18} />
			</button>
		{/if}

		<UiSwitch checked={instance.enabled} label="" onChange={() => onToggle?.(instance.id)} />
	</div>

	{#if expanded && configurable}
		<div class="acc">
			<ModuleSettingsForm {instance} />
			{#if canRemove}
				<button class="remove" onclick={() => onRemove?.(instance.id)} type="button">
					<UiIcon name="trash" size={15} />
					Удалить модуль
				</button>
			{/if}
		</div>
	{/if}
</div>

<style>
	/* Заливки нет: список идёт по открытой странице, строки держат только разделитель. Плашка
	   осталась лишь у поднятой строки — там она нужна, чтобы строка читалась поверх остальных */
	.mod {
		background: transparent;
		/* Переезд строки после отпускания: короткий доводчик до своего места */
		transition: transform 180ms cubic-bezier(0.2, 0, 0, 1);
		position: relative;
	}
	/* Пока строку тащат, она идёт за пальцем без анимации — иначе «отстаёт» */
	.mod.dragging {
		transition: none;
		z-index: 4;
		border-radius: var(--r-md);
		box-shadow: 0 12px 28px rgb(0 0 0 / 0.3);
		background: var(--card2);
	}
	.mod.off .mod-label .txt,
	.mod.off .mod-icon {
		opacity: 0.45;
	}
	/* Строка живёт на подложке слота: поля по бокам её же, чтобы текст не липнул
	   к скруглению, когда строка читается как отдельная карточка */
	.row {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		padding: var(--sp-3) var(--sp-4);
		min-height: 48px;
	}
	.grip {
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
	.grip:active {
		cursor: grabbing;
		background: var(--card2);
	}
	.mod-icon {
		width: 32px;
		height: 32px;
		border-radius: var(--r-sm);
		display: grid;
		place-items: center;
		background: var(--card2);
		color: var(--dim);
		flex-shrink: 0;
	}
	.mod-label {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		background: transparent;
		border: none;
		padding: 0;
		color: var(--text);
		font-size: var(--fs-md);
		font-weight: 600;
		text-align: left;
		cursor: pointer;
	}
	.mod-label .txt {
		min-width: 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.mod-label em {
		font-style: normal;
		font-size: var(--fs-xs);
		font-weight: 500;
		color: var(--dim);
		flex-shrink: 0;
	}
	.caret {
		width: 32px;
		height: 32px;
		display: grid;
		place-items: center;
		border: none;
		background: transparent;
		color: var(--dim);
		cursor: pointer;
		border-radius: var(--r-sm);
		flex-shrink: 0;
		transition: transform var(--dur-fast) ease;
	}
	.caret.open {
		transform: rotate(180deg);
	}
	.caret:active {
		background: var(--card2);
	}
	/* Раскрытые настройки — отдельная подложка: форма не сливается со строкой списка
	   и читается как вложенная карточка. Фон --bg, а не --card2: у .input в global.css
	   заливка --card2, на такой подложке поля остались бы с одной рамкой. */
	.acc {
		margin: var(--sp-1) var(--sp-3) var(--sp-4);
		padding: var(--sp-6);
		display: flex;
		flex-direction: column;
		gap: var(--sp-4);
		background: var(--card2);
		border-radius: var(--r-md);
		animation: acc-in var(--dur-base) var(--ease);
	}
	/* Появление: короткий подъём, чтобы спойлер выезжал из строки, а не мигал */
	@keyframes acc-in {
		from {
			opacity: 0;
			transform: translateY(-4px);
		}
	}
	.remove {
		align-self: flex-start;
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		background: transparent;
		border: none;
		padding: var(--sp-2) 0;
		color: var(--danger);
		font-size: var(--fs-sm);
		cursor: pointer;
	}
</style>
