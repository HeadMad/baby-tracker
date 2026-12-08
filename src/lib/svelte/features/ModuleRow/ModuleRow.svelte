<script>
	/**
	 * ModuleRow — строка модуля на экране настроек.
	 *
	 * Ручка перетаскивания, иконка, название, свитчер и шестерёнка.
	 * Шестерёнка раскрывает аккордеон с теми же настройками, что и «три точки»
	 * на карточке страницы — общая форма ModuleSettingsForm.
	 */
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiSwitch from '$lib/svelte/ui/UiSwitch/index.js';
	import ModuleSettingsForm from '../ModuleSettingsForm/index.js';
	import { MODULE_TYPES, hasSettings } from '$lib/js/Modules/index.js';

	let {
		instance,
		onToggle = null,
		onRemove = null,
		onMoveUp = null,
		onMoveDown = null,
		onDragStart = null,
		onDragOver = null,
		onDrop = null,
		dragging = false,
		canRemove = true
	} = $props();

	let expanded = $state(false);

	const meta = $derived(MODULE_TYPES[instance.type]);
	const label = $derived(instance.settings?.title || instance.title || meta?.label || instance.type);
	const icon = $derived(instance.settings?.icon || instance.icon || meta?.icon || 'settings');
	const configurable = $derived(hasSettings(instance));
</script>

<li class="mod" class:off={!instance.enabled} class:dragging>
	<div
		class="row"
		role="listitem"
		tabindex="-1"
		draggable="true"
		ondragstart={(e) => onDragStart?.(e, instance.id)}
		ondragover={(e) => onDragOver?.(e, instance.id)}
		ondrop={(e) => onDrop?.(e, instance.id)}
	>
		<span class="grip" aria-hidden="true"><UiIcon name="more" size={16} /></span>

		<span class="mod-icon"><UiIcon name={icon} size={17} /></span>

		<span class="mod-label">
			{label}
			{#if meta?.generic}<em>конструктор</em>{/if}
		</span>

		<div class="row-actions">
			<button class="mini" onclick={() => onMoveUp?.(instance.id)} aria-label="Выше" disabled={!onMoveUp}>
				<UiIcon name="chevron" size={15} />
			</button>
			<button class="mini down" onclick={() => onMoveDown?.(instance.id)} aria-label="Ниже" disabled={!onMoveDown}>
				<UiIcon name="chevron" size={15} />
			</button>
			{#if configurable}
				<button
					class="mini"
					class:active={expanded}
					onclick={() => (expanded = !expanded)}
					aria-expanded={expanded}
					aria-label="Настройки модуля"
				>
					<UiIcon name="settings" size={16} />
				</button>
			{/if}
			<UiSwitch checked={instance.enabled} label="" onChange={() => onToggle?.(instance.id)} />
		</div>
	</div>

	{#if expanded && configurable}
		<div class="acc">
			<ModuleSettingsForm {instance} />
			{#if canRemove}
				<button class="remove" onclick={() => onRemove?.(instance.id)}>
					<UiIcon name="trash" size={15} />
					Удалить модуль
				</button>
			{/if}
		</div>
	{/if}
</li>

<style>
	.mod {
		border-bottom: 1px solid var(--border);
		list-style: none;
	}
	.mod:last-child {
		border-bottom: none;
	}
	.mod.off .mod-label,
	.mod.off .mod-icon {
		opacity: 0.45;
	}
	.mod.dragging {
		opacity: 0.5;
	}
	.row {
		display: flex;
		align-items: center;
		gap: var(--sp-4);
		padding: var(--sp-4) 0;
		min-height: 52px;
	}
	.grip {
		color: var(--dim);
		opacity: 0.5;
		cursor: grab;
		display: grid;
		place-items: center;
		width: 18px;
	}
	.grip :global(svg) {
		transform: rotate(90deg);
	}
	.mod-icon {
		width: 34px;
		height: 34px;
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
		font-size: var(--fs-md);
		font-weight: 600;
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.mod-label em {
		font-style: normal;
		font-size: 10px;
		font-weight: 600;
		letter-spacing: 0.02em;
		padding: 1px 6px;
		border-radius: var(--r-pill);
		background: var(--accent-soft);
		color: var(--accent);
	}
	.row-actions {
		display: flex;
		align-items: center;
		gap: var(--sp-2);
		flex-shrink: 0;
	}
	.mini {
		width: 28px;
		height: 28px;
		border-radius: var(--r-sm);
		display: grid;
		place-items: center;
		border: none;
		background: transparent;
		color: var(--dim);
		cursor: pointer;
	}
	.mini:disabled {
		opacity: 0.25;
	}
	.mini.active {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.mini :global(svg) {
		transform: rotate(-90deg);
	}
	.mini.down :global(svg) {
		transform: rotate(90deg);
	}
	.acc {
		margin: 0 0 var(--sp-5) 48px;
		padding: var(--sp-6);
		background: var(--card2);
		border-radius: var(--r-md);
		animation: unfold var(--dur-fast) ease;
	}
	.acc :global(.field) {
		margin-bottom: var(--sp-5);
	}
	.remove {
		display: inline-flex;
		align-items: center;
		gap: var(--sp-3);
		background: transparent;
		border: none;
		color: var(--danger);
		font-size: var(--fs-sm);
		font-weight: 600;
		cursor: pointer;
		padding: var(--sp-3) 0;
	}
	@keyframes unfold {
		from {
			opacity: 0;
			transform: translateY(-4px);
		}
	}
</style>
