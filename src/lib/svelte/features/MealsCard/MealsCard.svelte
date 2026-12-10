<script>
	/**
	 * MealsCard — питание мамы.
	 *
	 * Кнопка добавления стоит внизу списка приёмов. Реакция ребёнка выбирается
	 * селектом с тегами (UiMultiSelect): по умолчанию «Без реакции», можно выбрать
	 * свою подпись — она сохраняется в записи и подтягивается в варианты дальше.
	 */
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiSegmented from '$lib/svelte/ui/UiSegmented/index.js';
	import UiSwitch from '$lib/svelte/ui/UiSwitch/index.js';
	import UiSheet from '$lib/svelte/ui/UiSheet/index.js';
	import UiMultiSelect from '$lib/svelte/ui/UiMultiSelect/index.js';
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

	/* Свои реакции копятся из уже сохранённых приёмов — отдельного хранилища не нужно */
	const ownReactions = $derived.by(() => {
		const seen = new Set();
		for (const m of trackerState.db.meals) {
			if (m.reaction === 'custom' && m.reactionLabel) seen.add(m.reactionLabel);
		}
		return [...seen];
	});

	/* Иконки к готовым реакциям — узнаваемее, чем одинаковые точки */
	const REACTION_ICON = {
		none: 'minus',
		trash: 'warn',
		colic: 'noise',
		stool: 'diaper',
		calm: 'check'
	};

	const reactionOptions = $derived([
		...Object.entries(REACTION).map(([value, meta]) => ({
			value,
			label: meta.label,
			icon: REACTION_ICON[value] || 'minus'
		})),
		...ownReactions.map((label) => ({ value: label, label }))
	]);

	/* Значением тега служит либо ключ REACTION, либо сама подпись своей реакции */
	function reactionValues(meal) {
		if (meal.reaction === 'custom') return meal.reactionLabel ? [meal.reactionLabel] : [];
		return [meal.reaction || 'none'];
	}

	function applyReaction(meal, values) {
		const picked = values.length ? values[values.length - 1] : 'none';
		/* «Без реакции» — это очистка: в ленте и отчёте запись не должна светиться как реакция */
		if (picked === 'none') {
			trackerState.setMealReaction(meal.id, null);
			toastState.push('Реакция убрана', 'ok');
			return;
		}
		if (REACTION[picked]) {
			trackerState.setMealReaction(meal.id, picked);
			toastState.push(`Реакция: ${REACTION[picked].label}`, 'ok');
			return;
		}
		trackerState.setMealReaction(meal.id, 'custom', picked);
		toastState.push(`Реакция: ${picked}`, 'ok');
	}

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

					<div class="reaction-row">
						<UiMultiSelect
							values={reactionValues(meal)}
							options={reactionOptions}
							multiple={false}
							placeholder="Без реакции"
							ariaLabel="Реакция ребёнка на приём"
							customTitle="Своя реакция"
							customPlaceholder="Например, беспокойный сон"
							customHint="Вариант сохранится и появится в списке для других приёмов"
							onchange={(values) => applyReaction(meal, values)}
						/>
					</div>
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
		margin-bottom: var(--sp-2);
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
		margin: 0 0 var(--sp-4);
		font-size: var(--fs-md);
		color: var(--text);
		line-height: 1.45;
	}
	.reaction-row {
		margin-top: var(--sp-3);
	}
	.add-row {
		margin-top: var(--sp-5);
	}
	.empty {
		margin: var(--sp-6) 0 0;
		text-align: center;
	}
</style>
