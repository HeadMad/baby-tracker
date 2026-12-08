<script>
	/**
	 * UiBars — столбики по дням для вкладки «Отчёты».
	 *
	 * Чистая разметка: точки приходят готовыми. Высота столбика — доля от
	 * максимума ряда, а не от общей шкалы: график сна (сотни минут) и график
	 * подгузников (единицы) иначе выглядели бы одинаково плоскими.
	 */
	let { points = [], unit = '', tone = 'accent', ariaLabel = 'Диаграмма' } = $props();

	const peak = $derived(Math.max(1, ...points.map((p) => p.value)));
	const pct = (v) => (v > 0 ? Math.max(6, Math.round((v / peak) * 100)) : 0);
</script>

<div class="bars tone-{tone}" role="img" aria-label={ariaLabel}>
	{#each points as p (p.date)}
		<div class="col" title="{p.date}: {p.value} {unit}">
			<span class="val">{p.value || '·'}</span>
			<span class="track">
				<span class="fill" style="height: {pct(p.value)}%"></span>
			</span>
			<span class="lbl">{p.label}</span>
		</div>
	{/each}
</div>

<style>
	.bars {
		--bar: var(--accent);
		display: flex;
		align-items: flex-end;
		gap: var(--sp-3);
		height: 132px;
	}
	.tone-accent {
		--bar: var(--accent);
	}
	.tone-lav {
		--bar: var(--lav);
	}
	.tone-mint {
		--bar: var(--mint);
	}
	.tone-info {
		--bar: var(--info);
	}
	.tone-danger {
		--bar: var(--danger);
	}
	.tone-dim {
		--bar: var(--dim);
	}
	.col {
		flex: 1;
		min-width: 0;
		height: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--sp-2);
	}
	.val {
		font-size: var(--fs-xs);
		font-weight: 700;
		color: var(--dim);
		font-variant-numeric: tabular-nums;
	}
	.track {
		flex: 1;
		width: 100%;
		display: flex;
		align-items: flex-end;
		background: color-mix(in srgb, var(--bar) 8%, transparent);
		border-radius: 6px 6px 2px 2px;
		overflow: hidden;
	}
	.fill {
		width: 100%;
		border-radius: 4px 4px 2px 2px;
		background: linear-gradient(180deg, var(--bar), color-mix(in srgb, var(--bar) 55%, transparent));
		transition: height var(--dur-base) var(--ease);
	}
	.lbl {
		font-size: var(--fs-xs);
		color: var(--dim);
		text-transform: capitalize;
	}
</style>
