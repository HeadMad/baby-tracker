<script>
	/**
	 * UiSection — смысловой блок настроек: карточка без обводки, в шапке — плашка с названием.
	 *
	 * Зачем карточка: экран настроек делится на группы, и раньше границу держал только воздух
	 * в 32px. Фон делает границу явной, но именно фоном — без рамки и без подложки-корыта вокруг
	 * плашки. Страница уже лежит на --bg, поэтому карточка на --card и плашка на --card2 дают
	 * два читаемых уровня, а третий (обводка) спорил бы за внимание.
	 *
	 * Действия блока (сортировать, добавить, включить все) живут в той же шапке справа: блок —
	 * это карточка, а не «панель над списком», поэтому кнопки прижаты к названию, а на узком
	 * экране переносятся на свою строку, а не жмут плашку в многоточие.
	 *
	 * `title` необязателен. В конструкторе модулей название блока уже сказано в шапке страницы
	 * («Модули» и подзаголовок «Дети · 6 модулей»), и плашка в карточке повторяла его дважды —
	 * там шапка держит только кнопки. Пустой title = карточка без плашки, заголовок не рисуется
	 * вообще, а не остаётся пустым чипом.
	 */
	let { title = '', meta = '', actions = null, children } = $props();
</script>

<section class="sect">
	<header class="sect-head">
		{#if title}<span class="pill">{title}</span>{/if}
		{#if meta}<span class="sect-meta">{meta}</span>{/if}
		{#if actions}
			<span class="sect-actions">{@render actions()}</span>
		{/if}
	</header>
	<div class="sect-body">
		{@render children()}
	</div>
</section>

<style>
	.sect {
		display: flex;
		flex-direction: column;
		gap: var(--sp-4);
		background: var(--card);
		border-radius: var(--r-lg);
		/* Низ уже держат поля строк списка — здесь только воздух под последней */
		padding: var(--sp-4) var(--sp-6) var(--sp-3);
	}
	.sect-head {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: var(--sp-3);
		min-height: 26px;
	}
	/* Плашка названия: только фон, без рамки. Отступы внутри — как у сегментов в карточках */
	.pill {
		display: inline-flex;
		align-items: center;
		min-height: 26px;
		padding: 0 var(--sp-5);
		border-radius: var(--r-pill);
		background: var(--card2);
		color: var(--dim);
		font-size: var(--fs-xs);
		font-weight: 700;
		letter-spacing: 0.6px;
		text-transform: uppercase;
		white-space: nowrap;
	}
	.sect-meta {
		font-size: var(--fs-xs);
		color: var(--dim);
	}
	.sect-actions {
		display: inline-flex;
		align-items: center;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: var(--sp-2);
		margin-left: auto;
	}
	/* На 320px две кнопки действий не влезали в строку на 1px и разъезжались на две.
	   Сужаем поля самих кнопок, а не прячем подписи: «Сортировать» и «Включить все»
	   в конструкторе настроек должны читаться словами */
	@media (max-width: 359px) {
		.sect-actions {
			gap: var(--sp-1);
		}
		.sect-actions :global(button) {
			padding-left: var(--btn-px-xs);
			padding-right: var(--btn-px-xs);
		}
	}
	.sect-body {
		display: flex;
		flex-direction: column;
		gap: var(--sp-4);
		min-width: 0;
	}
</style>
