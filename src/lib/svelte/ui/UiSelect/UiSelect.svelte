<script>
	/**
	 * UiSelect — выпадающий список с подписью.
	 * Используется в настройках модулей и при выборе роли родителя.
	 */
	let { label = '', value = $bindable(''), options = [], hint = '', onchange = null } = $props();
</script>

<label class="field">
	{#if label}<span class="lbl">{label}</span>{/if}
	<div class="sel-wrap">
		<select class="input sel" bind:value onchange={(e) => onchange?.(e.currentTarget.value)}>
			{#each options as opt (opt.value)}
				<option value={opt.value}>{opt.label}</option>
			{/each}
		</select>
	</div>
	{#if hint}<span class="hint">{hint}</span>{/if}
</label>

<style>
	.field {
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
		margin-bottom: var(--sp-6);
	}
	.lbl {
		font-size: var(--fs-sm);
		color: var(--dim);
		font-weight: 600;
	}
	.sel-wrap {
		position: relative;
	}
	.sel {
		appearance: none;
		width: 100%;
		padding-right: var(--sp-10);
	}
	.sel-wrap::after {
		content: '';
		position: absolute;
		right: var(--sp-6);
		top: 50%;
		width: 8px;
		height: 8px;
		border-right: 2px solid var(--dim);
		border-bottom: 2px solid var(--dim);
		transform: translateY(-70%) rotate(45deg);
		pointer-events: none;
	}
</style>
