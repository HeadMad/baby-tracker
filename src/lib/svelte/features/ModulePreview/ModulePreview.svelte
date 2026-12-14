<script>
	/**
	 * ModulePreview — карточка-предпросмотр нового модуля.
	 *
	 * Показывает, как модуль будет выглядеть на странице ребёнка или родителей: та же шапка
	 * `UiCard` (иконка, название, действия справа) и то же тело. Собирается из черновика
	 * конструктора, а не из базы: карточки настоящих модулей (`SleepCard`, `RemindersCard`
	 * и т. д.) живут на данных, и подставить им несозданный модуль нельзя.
	 *
	 * Поэтому тело — макет: раскладка повторена, но ничего не притворяется живым. Тап не
	 * проходит (`.preview { pointer-events: none }`), кнопки нарисованы, а не собраны из
	 * `UiButton` — у настоящих кнопок есть состояние загрузки и фокус, которых здесь быть не
	 * должно. Подпись под карточкой проговаривает это словами.
	 *
	 * «?» появляется ровно тогда, когда заполнена помощь: пустое поле — нет знака.
	 */
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import { kindOf } from '$lib/js/Modules/index.js';

	let { kind = 'timer', values = {} } = $props();

	const meta = $derived(kindOf(kind));
	const title = $derived(String(values?.title || '').trim() || 'Новый модуль');
	const icon = $derived(values?.icon || meta.icon);
	const help = $derived(String(values?.help || '').trim());
	/* Подсказок у нового модуля нет: они приходят от типа, а тип ещё не выбран окончательно */
	const info = $derived({ about: help, tips: [] });
</script>

<div class="preview">
	<UiCard {title} {icon} info={info}>
		{#snippet aside()}
			{#if kind === 'timer'}
				<span class="today muted">Сегодня: 0</span>
			{:else}
				<span class="round" aria-hidden="true"><UiIcon name="plus" size={18} /></span>
			{/if}
		{/snippet}

		{#if kind === 'timer'}
			<!-- Раскладка «Сна» и «Купания»: счётчик слева, действие справа -->
			<div class="trow">
				<div class="facts">
					<span class="big">00:00</span>
					<span class="note">Готовы начать</span>
				</div>
				<span class="pill on">Начать</span>
			</div>
			<p class="line muted">Последний раз — 18 минут в 15:40</p>
		{:else}
			<!-- Раскладка «Напоминаний»: группа, галочка, текст и время -->
			<p class="group muted">Предстоят</p>
			<ul class="list">
				<li>
					<span class="tick"><UiIcon name="clock" size={14} /></span>
					<span class="txt">
						<span class="name">Витамин D</span>
						<span class="when muted">Сегодня, 19:00</span>
					</span>
				</li>
				<li>
					<span class="tick"><UiIcon name="clock" size={14} /></span>
					<span class="txt">
						<span class="name">Массаж</span>
						<span class="when muted">Завтра, 09:30</span>
					</span>
				</li>
			</ul>
		{/if}
	</UiCard>

	{#if help}
		<!-- «?» в макете не нажимается, поэтому набранный текст показываем здесь: иначе он нигде не виден -->
		<p class="under">
			<span class="q" aria-hidden="true"><UiIcon name="help" size={14} /></span>
			<span>{help}</span>
		</p>
	{/if}

	<p class="caption muted">
		Так карточка будет выглядеть на странице ребёнка или родителей. Пока это макет — данные
		появятся после сохранения.
	</p>
</div>

<style>
	/* Макет не должен ловить тапы: ни «?», ни кнопки здесь ничего не открывают */
	.preview {
		pointer-events: none;
	}
	.today {
		font-size: var(--fs-sm);
	}
	/* Текст помощи: та же строка, что откроется по «?», только без нажатия */
	.under {
		display: flex;
		align-items: flex-start;
		gap: var(--sp-2);
		margin: var(--sp-3) var(--sp-2) 0;
		font-size: var(--fs-xs);
		line-height: var(--lh-relaxed);
		color: var(--dim);
	}
	.q {
		display: grid;
		place-items: center;
		flex: none;
		height: 18px;
	}
	/* Круглая кнопка шапки того же размера, что «?» в UiCard: действия блока стоят в одном ряду */
	.round {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border-radius: 50%;
		color: var(--dim);
	}
	.trow {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--sp-4);
		padding: var(--sp-2) 0;
	}
	.facts {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}
	/* Кегль тот же, что у UiTimerRow: цифры не должны дёргать строку */
	.big {
		font-size: 40px;
		line-height: 1;
		font-variant-numeric: tabular-nums;
		font-weight: 600;
	}
	.note {
		font-size: var(--fs-xs);
		color: var(--dim);
	}
	/* Кнопка нарисована, а не собрана: у UiButton с disabled не видно вида действия */
	.pill {
		display: inline-flex;
		align-items: center;
		min-height: 40px;
		padding: 0 var(--btn-px-md);
		border-radius: var(--r-sm);
		font-size: var(--fs-sm);
		font-weight: 600;
		white-space: nowrap;
	}
	.pill.on {
		background: var(--accent);
		color: #fff;
	}
	.group {
		font-size: var(--fs-xs);
		margin: var(--sp-2) 0 var(--sp-1);
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
	}
	.list li {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		padding: var(--sp-2) 0;
	}
	.tick {
		display: grid;
		place-items: center;
		width: 24px;
		height: 24px;
		flex-shrink: 0;
		border-radius: var(--r-pill);
		border: 1px solid var(--border);
		color: var(--dim);
	}
	.txt {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}
	.name {
		font-size: var(--fs-sm);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.when {
		font-size: var(--fs-xs);
	}
	.line {
		font-size: var(--fs-xs);
		margin: var(--sp-2) 0 0;
	}
	.caption {
		font-size: var(--fs-xs);
		margin: var(--sp-2) 0 0;
	}
</style>
