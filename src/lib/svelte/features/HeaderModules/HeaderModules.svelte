<script>
	/**
	 * HeaderModules — «три точки» справа от колокольчика.
	 *
	 * В попап попадают только модули блока «Общие» из настроек: белый шум и всё,
	 * что появится там позже. Каждый пункт открывает свой экран — шторку снизу или
	 * модалку, это решает его тип (см. HeaderModuleHost).
	 *
	 * Если общих модулей нет — кнопки нет совсем: пустое меню из одних настроек
	 * только мешает.
	 */
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiMenu from '$lib/svelte/ui/UiMenu/index.js';
	import { trackerState, uiState } from '$lib/svelte/state/index.js';
	import { iconOf, labelOf } from '$lib/js/Modules/index.js';

	let open = $state(false);

	const modules = $derived(trackerState.headerModules());

	function pick(id) {
		open = false;
		uiState.openHeaderModule(id);
	}
</script>

{#if modules.length}
	<UiMenu bind:open align="end" wide>
		{#snippet trigger({ toggle })}
			<button class="round" onclick={toggle} aria-label="Модули" aria-expanded={open}>
				<UiIcon name="moreVertical" size={20} />
			</button>
		{/snippet}

		{#snippet content()}
			<ul class="mods">
				{#each modules as m (m.id)}
					<li>
						<button onclick={() => pick(m.id)}>
							<UiIcon name={iconOf(m)} size={18} />
							<span>{labelOf(m)}</span>
						</button>
					</li>
				{/each}
			</ul>
		{/snippet}
	</UiMenu>
{/if}

<style>
	.round {
		width: 44px;
		height: 44px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--card2);
		border: none;
		color: var(--text);
		cursor: pointer;
	}
	.round:active {
		transform: scale(0.95);
	}
	.mods {
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.mods button {
		width: 100%;
		display: flex;
		align-items: center;
		gap: var(--sp-4);
		padding: var(--sp-4) var(--sp-5);
		border: none;
		border-radius: var(--r-sm);
		background: transparent;
		color: var(--text);
		font-size: var(--fs-md);
		font-weight: 600;
		text-align: left;
		cursor: pointer;
	}
	.mods button :global(svg) {
		color: var(--dim);
		flex-shrink: 0;
	}
	.mods button span {
		min-width: 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.mods button:active {
		background: var(--card2);
	}
</style>
