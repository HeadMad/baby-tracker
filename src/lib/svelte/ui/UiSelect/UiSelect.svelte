<script>
	/**
	 * UiSelect — выпадающий список с подписью.
	 * Используется в настройках модулей и при выборе роли родителя.
	 */
	let { label = '', value = $bindable(''), options = [], hint = '', onchange = null } = $props();
</script>

<label class="field">
	{#if label}<span class="lbl">{label}</span>{/if}
	<div class="control-wrap">
		<div class="sel-wrap">
			<select class="input sel" bind:value onchange={(e) => onchange?.(e.currentTarget.value)}>
				{#each options as opt (opt.value)}
					<option value={opt.value}>{opt.label}</option>
				{/each}
			</select>
		</div>
		{#if hint}<span class="hint">{hint}</span>{/if}
	</div>
</label>

<style>
	.field {
		display: grid;
		grid-template-columns: 140px 1fr;
		align-items: center;
		gap: var(--sp-4);
		margin-bottom: var(--sp-3);
	}
	.lbl {
		font-size: var(--fs-sm);
		color: var(--text);
		font-weight: 600;
	}
	.control-wrap {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.sel-wrap {
		position: relative;
	}
	.sel {
		appearance: none;
		width: 100%;
		padding: 3px 8px;
		padding-right: var(--sp-10);
		font-size: var(--fs-sm);
		height: 30px;
	}
	.sel-wrap::after {
		content: '';
		position: absolute;
		right: var(--sp-4);
		top: 50%;
		width: 7px;
		height: 7px;
		border-right: 2px solid var(--dim);
		border-bottom: 2px solid var(--dim);
		transform: translateY(-70%) rotate(45deg);
		pointer-events: none;
	}
	.hint {
		font-size: var(--fs-xs);
		color: var(--dim);
	}
</style>
