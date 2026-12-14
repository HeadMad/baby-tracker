<script>
	/**
	 * BathCard — карточка «Купание», модуль-таймер.
	 *
	 * Устроена как «Сон»: одно действие запускает запись, второе её закрывает, всё остальное время
	 * тикает счётчик от метки старта. Порядок строк тот же — небо у «Сна» тут заменяет спокойная
	 * гладь воды, но раскладка нижней строки общая, из `UiTimerRow`: крупный таймер слева, кнопка
	 * справа. Поэтому сюда не копировались ни кегль, ни поведение кнопки на узком экране.
	 *
	 * Когда купания нет и сегодня ничего не отмечено, на месте таймера стоит «Готовы начать» с
	 * подсказкой — так же, как в «Сне»: состояние читается без нажатия, кнопка не единственный
	 * источник смысла.
	 *
	 * Действие — единственное на карточку, поэтому оно подписано словами, а не иконкой: «Начать
	 * купание» без подписи превратилось бы в неочевидный треугольник.
	 */
	import { base } from '$app/paths';
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiTimerRow from '$lib/svelte/ui/UiTimerRow/index.js';
	import { trackerState, toastState } from '$lib/svelte/state/index.js';
	import { eventDay, fmtT, todayStr } from '$lib/js/Date/index.js';
	import { fmtDur } from '$lib/js/Format/index.js';
	import { moduleInfo } from '$lib/js/Modules/index.js';

	let { title = 'Купание', cardId = '' } = $props();

	const active = $derived(trackerState.activeBath);
	const todayList = $derived(trackerState.db.baths.filter((b) => eventDay(b.start) === todayStr()));
	const lastBath = $derived(todayList[todayList.length - 1] || null);
	/* Сегодня купались, но не сейчас: показываем итог последнего купания вместо пустого экрана */
	const doneNote = $derived(
		lastBath
			? `последнее в ${fmtT(lastBath.start)}${lastBath.end ? ` · ${fmtDur(new Date(lastBath.end) - new Date(lastBath.start))}` : ''}`
			: 'ещё не отмечено сегодня'
	);

	function toggle() {
		if (active) {
			const id = trackerState.bathStop();
			toastState.pushUndo('Купание сохранено', () => trackerState.removeRecord('baths', id));
		} else {
			trackerState.bathStart();
			toastState.push('Купание началось', 'ok');
		}
	}
</script>

<UiCard title={title} icon="bath" collapsible {cardId} info={moduleInfo('bath')}>
	{#snippet aside()}
		<a class="today-link muted" href={`${base}/diary/?c=baths`}>Сегодня: {todayList.length}</a>
	{/snippet}

	<div class="bath">
		<UiTimerRow
			start={active ? active.start : null}
			size={30}
			title={lastBath ? '' : 'Готовы начать'}
			note={active ? `начали в ${fmtT(active.start)}` : doneNote}
		>
			{#snippet action()}
				<UiButton
					variant={active ? 'primary' : 'ghost'}
					small
					icon={active ? 'stop' : 'play'}
					onclick={toggle}
				>
					{active ? 'Закончить купание' : 'Начать купание'}
				</UiButton>
			{/snippet}
		</UiTimerRow>
	</div>
</UiCard>

<style>
	/* «Сегодня: N» — ссылка в дневник с фильтром этой коллекции */
	.today-link {
		text-decoration: none;
	}
	.today-link:hover {
		color: var(--text);
	}
	/* Та же нижняя граница, что у сцены «Сна»: строка прижата к низу блока, а не висит по центру */
	.bath {
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		/* 90px: столько же воздуха над строкой, сколько у сцены «Сна» — карточки-таймеры
		   должны читаться как один тип, а не как две разные высоты подряд */
		min-height: 90px;
		/* Свой кегль для узкого экрана: у купания счётчик мельче сна, 34px здесь были бы лишними */
		--tmr-narrow: 30px;
	}
</style>
