<script>
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiSegmented from '$lib/svelte/ui/UiSegmented/index.js';
	import UiSwitch from '$lib/svelte/ui/UiSwitch/index.js';
	import UiSheet from '$lib/svelte/ui/UiSheet/index.js';
	import { trackerState, toastState } from '$lib/svelte/state/index.js';
	import { MEAL, REACTION } from '$lib/js/Db/index.js';
	import { eventDay, fmtT, todayStr } from '$lib/js/Date/index.js';

	let { title = 'Питание', cardId = '' } = $props();

	let sheetOpen = $state(false);
	let mealType = $state('breakfast');
	let products = $state('');
	let isNew = $state(false);

	const todayMeals = $derived(
		trackerState.db.meals
			.filter((m) => eventDay(m.time) === todayStr())
			.sort((a, b) => new Date(b.time) - new Date(a.time))
	);

	function save() {
		trackerState.addMeal({ mealType, products: products.trim(), isNew });
		toastState.push('Приём пищи записан', 'ok');
		products = '';
		isNew = false;
		sheetOpen = false;
	}

	function react(id, key) {
		trackerState.setMealReaction(id, key);
		toastState.push(`Реакция: ${REACTION[key].label}`, 'ok');
	}
</script>

<UiCard title={title} icon="food" collapsible {cardId}>
	<UiButton variant="ghost" icon="plus" block small onclick={() => (sheetOpen = true)}>
		Добавить прием пищи
	</UiButton>

	{#if todayMeals.length}
		<ul class="meals">
			{#each todayMeals as meal (meal.id)}
				<li class="meal">
					<div class="meal-top">
						<span class="meal-time mono">{fmtT(meal.time)}</span>
						<span class="meal-type">{MEAL[meal.mealType]?.label}</span>
						{#if meal.isNew}<span class="tag-new">новое</span>{/if}
					</div>
					{#if meal.products}<p class="meal-products">{meal.products}</p>{/if}
					<div class="reactions">
						{#each Object.entries(REACTION) as [key, meta] (key)}
							<button
								class="react"
								class:on={meal.reaction === key}
								onclick={() => react(meal.id, key)}
								aria-pressed={meal.reaction === key}
							>
								{meta.label}
							</button>
						{/each}
					</div>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="muted empty">Сегодня приёмов пищи ещё нет.</p>
	{/if}

	<p class="hint">
		Приёмы пищи попадают в ленту дневника с реакцией ребёнка — удобно для поиска триггеров.
	</p>
</UiCard>

<UiSheet bind:open={sheetOpen} title="Приём пищи">
	<UiSegmented
		bind:value={mealType}
		ariaLabel="Тип приёма"
		options={Object.entries(MEAL).map(([value, meta]) => ({ value, label: meta.label }))}
	/>
	<label class="field">
		<span>Что ели</span>
		<input class="input" bind:value={products} placeholder="Овсянка, кофе, банан…" />
	</label>
	<UiSwitch bind:checked={isNew} label="Новый продукт" hint="Отмечайте, чтобы отследить реакцию" />
	{#snippet footer()}
		<UiButton variant="primary" block onclick={save}>Сохранить</UiButton>
		<UiButton variant="ghost" block onclick={() => (sheetOpen = false)}>Отмена</UiButton>
	{/snippet}
</UiSheet>

<style>
	.meals {
		display: flex;
		flex-direction: column;
		gap: var(--sp-4);
		margin-top: var(--sp-6);
	}
	.meal {
		padding: var(--sp-5) var(--sp-6);
		border-radius: var(--r-md);
		background: var(--card2);
		border: 1px solid var(--border);
	}
	.meal-top {
		display: flex;
		align-items: center;
		gap: var(--sp-4);
		margin-bottom: var(--sp-2);
	}
	.meal-time {
		font-size: var(--fs-sm);
		color: var(--dim);
		font-weight: 700;
	}
	.meal-type {
		font-size: var(--fs-md);
		font-weight: 700;
	}
	.tag-new {
		font-size: 10px;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.5px;
		color: var(--lav);
		background: var(--lav-soft);
		border-radius: var(--r-pill);
		padding: 2px 7px;
	}
	.meal-products {
		font-size: var(--fs-md);
		margin-bottom: var(--sp-3);
	}
	.reactions {
		display: flex;
		gap: var(--sp-2);
		flex-wrap: wrap;
	}
	.react {
		min-height: 34px;
		padding: 0 var(--sp-4);
		border-radius: var(--r-pill);
		border: 1px solid var(--border);
		font-size: var(--fs-xs);
		font-weight: 600;
		color: var(--dim);
	}
	.react.on {
		background: var(--accent-soft);
		border-color: var(--accent);
		color: var(--accent);
	}
	.empty {
		margin-top: var(--sp-5);
	}
</style>
