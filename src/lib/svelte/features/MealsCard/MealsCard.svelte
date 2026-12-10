<script>
	/**
	 * MealsCard — питание родителя.
	 *
	 * Только запись еды: тип приёма, продукты, метка «новый продукт». Реакции ребёнка
	 * здесь больше не живут — для них отдельный модуль «Беспокойство», а связь
	 * «еда → беспокойство» дневник считает сам по времени.
	 * Кнопка добавления стоит внизу, после уже записанных приёмов.
	 */
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiSegmented from '$lib/svelte/ui/UiSegmented/index.js';
	import UiSwitch from '$lib/svelte/ui/UiSwitch/index.js';
	import UiSheet from '$lib/svelte/ui/UiSheet/index.js';
	import { trackerState, toastState } from '$lib/svelte/state/index.js';
	import { MEAL } from '$lib/js/Db/index.js';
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
</script>

<UiCard title={title} icon="food" collapsible {cardId}>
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
				</li>
			{/each}
		</ul>
	{:else}
		<p class="muted empty">Сегодня приёмов пищи ещё нет.</p>
	{/if}

	<!-- Кнопка добавления — внизу списка, после уже записанных приёмов -->
	<div class="add-row">
		<UiButton variant="ghost" icon="plus" block small onclick={() => (sheetOpen = true)}>
			Добавить приём пищи
		</UiButton>
	</div>

	<p class="hint">
		Еда родителя попадает в дневник. К эпизоду беспокойства ребёнка дневник сам подтягивает
		приёмы пищи и лекарства за 12 часов до него.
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
		margin-top: var(--sp-4);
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
	}
	.meal-time {
		font-size: var(--fs-sm);
		font-weight: 700;
		color: var(--accent);
	}
	.meal-type {
		font-size: var(--fs-sm);
		color: var(--dim);
	}
	.tag-new {
		margin-left: auto;
		padding: 1px 7px;
		border-radius: var(--r-pill);
		background: var(--mint-soft);
		color: var(--mint);
		font-size: var(--fs-xs);
		font-weight: 700;
	}
	.meal-products {
		margin: var(--sp-2) 0 0;
		font-size: var(--fs-md);
		color: var(--text);
		line-height: 1.45;
	}
	.add-row {
		margin-top: var(--sp-5);
	}
	.empty {
		margin: var(--sp-6) 0 0;
		text-align: center;
	}
</style>
