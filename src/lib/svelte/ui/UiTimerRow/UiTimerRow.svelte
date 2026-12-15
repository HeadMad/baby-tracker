<script>
	/**
	 * UiTimerRow — нижняя строка модуля-таймера: слева крупный счётчик с подписью, справа действие.
	 *
	 * Вынесено из «Сна», потому что «Купание» — тот же тип модуля, только без неба: одно действие
	 * запускает запись, второе закрывает её, а всё остальное время на экране тикает время с метки
	 * старта. Держать эту раскладку в каждой карточке по отдельности значит разъезжаться в кегле,
	 * отступах и поведении кнопки на узком экране. Здесь она одна.
	 *
	 * Кегль таймера одинаков в обоих состояниях: сон это или купание, идёт отсчёт или нет — цифры
	 * не должны менять размер, иначе строка «прыгает» при переключении. Кнопка прижата вправо и
	 * переносится на свою строку, а не выдавливает цифры.
	 *
	 * Цвета берутся у карточки: на небе «Сна» она задаёт --ink, в обычной карточке переменных нет и
	 * срабатывают --text и --dim. Сам компонент палитру не навязывает.
	 */
	import UiTimer from '../UiTimer/index.js';

	/* skip — время внутри окна, которое в таймер не идёт (короткие просыпания и засыпания);
	   noteHref — подпись становится ссылкой в дневник, отфильтрованный по этому промежутку */
	let { start = null, size = 40, title = '', note = '', noteHref = null, skip = 0, action = null } = $props();
</script>

{#snippet noteLine()}
	{#if note}
		{#if noteHref}
			<a class="note link" href={noteHref}>{note}</a>
		{:else}
			<span class="note">{note}</span>
		{/if}
	{/if}
{/snippet}

<div class="trow">
	<div class="facts">
		{#if start}
			<UiTimer {start} {size} skipMs={skip} />
			{@render noteLine()}
		{:else}
			{#if title}<span class="facts-title">{title}</span>{/if}
			{@render noteLine()}
		{/if}
	</div>

	{#if action}
		<div class="cta">{@render action()}</div>
	{/if}
</div>

<style>
	/* relative + z-index: строка лежит поверх слоёв неба, которые тянутся по всей карточке */
	.trow {
		position: relative;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: var(--sp-3) var(--sp-4);
	}
	.facts {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 1px;
		min-width: 0;
	}
	.note {
		font-size: var(--fs-xs);
		line-height: 1.25;
		color: var(--ink-soft, var(--dim));
		transition: color 600ms ease;
	}
	/* Подпись-ссылка ведёт в дневник, отфильтрованный по промежутку. Единственный признак ссылки —
	   пунктир: цвет здесь занят состоянием (день/ночь), подчёркивать его нечем */
	.note.link {
		text-decoration: underline dotted;
		text-underline-offset: 2px;
	}
	.note.link:hover {
		color: var(--ink, var(--text));
	}
	.facts-title {
		font-size: var(--fs-base);
		font-weight: 700;
		color: var(--ink, var(--text));
		transition: color 600ms ease;
	}
	/* margin-left: auto держит кнопку у правого края и тогда, когда строка переносится */
	.cta {
		display: flex;
		justify-content: flex-end;
		flex-shrink: 0;
		margin-left: auto;
	}

	/* На 320px с классической полосой прокрутки восьмизначный таймер («11:07:01») и подпись
	   действия расходятся по ширине на считаные пиксели: жмём саму кнопку, а не цифры.
	   Размер задаёт UiTimer инлайном, поэтому шаг вниз требует !important — единственное место,
	   где он оправдан. Кегль узкого экрана карточка может подменить своей переменной: «Купанию»
	   хватает 30px, «Сну» нужно 34. Оба состояния берут один размер — переключение не должно
	   менять кегль. */
	@media (max-width: 380px) {
		.facts :global(.timer) {
			font-size: var(--tmr-narrow, 34px) !important;
		}
		.cta :global(.btn svg) {
			display: none;
		}
		.cta :global(.btn) {
			padding-left: var(--btn-px-md);
			padding-right: var(--btn-px-md);
		}
	}
</style>
