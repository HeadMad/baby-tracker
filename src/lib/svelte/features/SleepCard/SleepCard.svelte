<script>
	/**
	 * SleepCard — карточка «Сон» на странице ребёнка.
	 *
	 * Внутри карточки — маленькое небо: пока малыш спит, на нём ночь, звёзды и поднимающаяся луна;
	 * когда просыпается, луна уходит за горизонт и встаёт солнце. Небо занимает всю карточку, включая
	 * шапку (`bleed` у UiCard): сцена растянута по самому блоку, а тело только держит под неё место.
	 * Поэтому название, чип и «?» стоят прямо на небе и красятся его палитрой — в ночи светлым,
	 * на рассвете тёмным. При сворачивании тело схлопывается, и небо плавно гаснет вместе с ним:
	 * остаётся обычная шапка блока в цветах темы.
	 *
	 * Раскладка сцены: вся нижняя строка собрана у нижнего края блока — крупный таймер слева,
	 * кнопка справа. Таймер одинаков в обоих состояниях — один кегль и один вес: сон это или
	 * бодрствование, цифры не должны менять размер, иначе строка «прыгает» при переключении. Сверху остаётся небо: луна и солнце живут в верхней половине, и цифры
	 * их больше не задевают даже на 320px.
	 *
	 * Пол ребёнка — не украшение, а грамматика: «Проснулся» у девочки читается ошибкой, поэтому
	 * подпись кнопки и тост берут форму из js/Gender. Пустой пол (старые профили, ещё не выбранный)
	 * даёт нейтральную мужскую форму.
	 *
	 * Переходы идут по смене класса `night`, поэтому анимация стартует ровно в момент нажатия
	 * «Уложить» или «Проснулся», а не при загрузке страницы.
	 *
	 * Звёзды расставляются формулой по золотому сечению, а не Math.random: раскладка стабильна
	 * между рендерами и не «прыгает» после перерисовки таймера.
	 */
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiTimer from '$lib/svelte/ui/UiTimer/index.js';
	import { trackerState, toastState, clockState } from '$lib/svelte/state/index.js';
	import { fmtT } from '$lib/js/Date/index.js';
	import { moduleInfo } from '$lib/js/Modules/index.js';
	import { pickSex } from '$lib/js/Gender/index.js';

	let { title = 'Сон', cardId = '' } = $props();

	const active = $derived(trackerState.activeSleep);
	const child = $derived(trackerState.activeChild);

	/** Последнее завершённое пробуждение — чтобы показать, сколько малыш уже бодрствует */
	const lastWake = $derived(
		[...trackerState.db.sleep].filter((s) => s.end).sort((a, b) => new Date(b.end) - new Date(a.end))[0] || null
	);

	/**
	 * Время коротких снов, которые в дневник не попали (`wakePausedMs`): такой сон считается
	 * несостоявшимся и бодрствование не удлиняет. Именно поэтому таймер после «Проснулся»
	 * встаёт на прежнюю отметку, а не начинает с нуля.
	 */
	const wakePaused = $derived(Math.max(0, Number(lastWake?.wakePausedMs) || 0));

	/** Сколько длится текущее состояние: сон или бодрствование. null — считать не от чего */
	const elapsed = $derived(
		active
			? Math.max(0, clockState.now - new Date(active.start).getTime())
			: lastWake
				? Math.max(0, clockState.now - new Date(lastWake.end).getTime() - wakePaused)
				: null
	);

	/** Начало бодрствования с учётом паузы: сдвигаем вперёд, иначе «с 12:00» не сойдётся с таймером */
	const wakeStart = $derived(
		lastWake ? new Date(new Date(lastWake.end).getTime() + wakePaused).toISOString() : null
	);

	/** Звёзды: x/y в процентах, размер в пикселях, период мерцания и задержка — всё детерминированно */
	const STARS = Array.from({ length: 26 }, (_, i) => {
		const golden = (i * 0.6180339887) % 1;
		return {
			x: +(golden * 100).toFixed(2),
			y: +(18 + ((i * 0.3713) % 1) * 54).toFixed(2),
			s: +(1.1 + ((i * 7) % 5) * 0.3).toFixed(2),
			tw: +(2.8 + ((i * 11) % 9) * 0.45).toFixed(2),
			dl: +(((i * 13) % 17) * 0.4).toFixed(2)
		};
	});

	/** Время для чипа: часы и минуты, без секунд и без длинного «11 ч 07 мин» — шапка узкая */
	function hm(ms) {
		const total = Math.floor(Math.max(0, ms) / 60000);
		const h = Math.floor(total / 60);
		return h ? `${h}ч ${String(total % 60).padStart(2, '0')}м` : `${total}м`;
	}

	function toggle() {
		if (active) {
			const res = trackerState.sleepStop();
			/* Сон короче пяти минут в дневник не идёт: запись убрана, а её минуты легли в паузу
			   бодрствования — таймер слева вернётся на ту отметку, где стоял */
			if (res.status === 'discarded') {
				toastState.push('Сон короче 5 минут — не записан, бодрствование продолжается', 'info');
				return;
			}
			/* Запись уже в дневнике: пять секунд, чтобы отменить случайный «Проснулся» */
			toastState.pushUndo('Сон записан', () => trackerState.removeRecord('sleep', res.id));
		} else {
			const res = trackerState.sleepStart();
			/* Бодрствование было короче пяти минут — это тот же сон, а не новый */
			if (res.status === 'resumed') {
				toastState.push('Бодрствование короче 5 минут — продолжаем прошлый сон', 'info');
				return;
			}
			toastState.push(pickSex(child, 'Малыш уложен — таймер пошёл', 'Малышка уложена — таймер пошёл'), 'ok');
		}
	}
</script>

<UiCard
	title={title}
	icon={active ? 'moon' : 'sun'}
	class={active ? 'sky-night' : 'sky-day'}
	collapsible
	bleed
	{cardId}
	info={moduleInfo('sleep')}
>
	{#snippet aside({ collapsed })}
		<!-- Чип живёт в шапке, но время появляется в нём только у свёрнутого блока:
		     развёрнутый показывает большой таймер в сцене -->
		<span class="state" class:asleep={!!active}>
			<i class="dot"></i>
			<span class="state-txt">{active ? 'Спит' : 'Бодрствует'}</span>
			{#if collapsed && elapsed !== null}
				<span class="sep" aria-hidden="true">·</span>
				<b class="elapsed">{hm(elapsed)}</b>
			{/if}
		</span>
	{/snippet}

	<div class="scene" class:night={!!active}>
		<!-- Всё небо декоративно: смысл несут таймер, подпись и кнопка -->
		<div class="layers" aria-hidden="true">
			<span class="plane day"></span>
			<span class="plane night">
				<span class="stars">
					{#each STARS as s (s.x)}
						<i style="--x:{s.x}%;--y:{s.y}%;--s:{s.s}px;--tw:{s.tw}s;--dl:{s.dl}s"></i>
					{/each}
				</span>
				<span class="shoot"></span>
			</span>
			<span class="horizon"></span>
			<span class="hill back"></span>
			<span class="hill front"></span>
			<span class="orb sun"><span class="rays"></span><span class="core"></span></span>
			<span class="orb moon"><span class="halo"></span><span class="core"></span></span>
			<span class="vignette"></span>
		</div>

		<!-- Вся нижняя строка у нижнего края блока: крупный таймер слева, кнопка справа.
		     Верхняя половина отдана небу — луне и солнцу, поэтому цифры их не задевают -->
		<div class="row">
			<div class="facts">
				{#if active}
					<UiTimer start={active.start} size={40} />
					<span class="note">спит с {fmtT(active.start)}</span>
				{:else if lastWake}
					<UiTimer start={lastWake.end} size={40} />
					<span class="note">бодрствует с {fmtT(wakeStart)}</span>
				{:else}
					<span class="facts-title">Готовы начать</span>
					<span class="note">нажмите «Уложить», когда малыш заснёт</span>
				{/if}
			</div>

			<div class="cta">
				<UiButton
					variant={active ? 'primary' : 'ghost'}
					small
					icon={active ? 'sun' : 'moon'}
					onclick={toggle}
				>
					{active ? pickSex(child, 'Проснулся', 'Проснулась') : 'Уложить'}
				</UiButton>
			</div>
		</div>
	</div>
</UiCard>

<style>
	/* ════════════════════════════════════════════════════════════
	   Палитра неба — на самой карточке, а не на сцене: сцена занимает
	   весь блок вместе с шапкой, поэтому название, чип и «?» тоже стоят
	   на небе и берут его краски. Селекторы глобальные: у них общий
	   предок с UiCard, свои скоупы тут не сработают.
	   ════════════════════════════════════════════════════════════ */
	:global(.card.sky-day) {
		--sky-top: #ffe9c6;
		--sky-mid: #ffd1a1;
		--sky-bot: #ffb078;
		--ink: #4a3222;
		--ink-soft: rgba(74, 50, 34, 0.72);
		--halo: rgba(255, 236, 190, 0.95);
		--horizon-glow: rgba(255, 244, 214, 0.9);
		--sun-core: #ffd166;
		--sun-ray: rgba(255, 197, 105, 0.5);
		--hill-1: rgba(126, 88, 62, 0.24);
		--hill-2: rgba(96, 64, 46, 0.4);
		--glass: rgba(255, 255, 255, 0.5);
		--glass-line: rgba(74, 50, 34, 0.18);
		--btn-bg: rgba(255, 255, 255, 0.5);
		--btn-line: rgba(74, 50, 34, 0.24);
		--dot: #e08a2f;
		--vignette: rgba(150, 92, 46, 0.14);
	}

	/* Ночь: одна и та же в обеих темах — ночное небо ночью и остаётся ночным */
	:global(.card.sky-night) {
		--ink: #f4f0ff;
		--ink-soft: rgba(244, 240, 255, 0.74);
		--halo: rgba(190, 176, 255, 0.55);
		--horizon-glow: rgba(126, 118, 220, 0.45);
		--hill-1: rgba(8, 10, 30, 0.55);
		--hill-2: rgba(5, 6, 22, 0.72);
		--glass: rgba(255, 255, 255, 0.14);
		--glass-line: rgba(255, 255, 255, 0.24);
		--btn-bg: rgba(255, 255, 255, 0.2);
		--btn-line: rgba(255, 255, 255, 0.34);
		--dot: #b7a7ff;
		--vignette: rgba(4, 6, 24, 0.3);
	}

	/* День в тёмной теме: тот же рассвет, только приглушённый — карточка тёмная */
	:global(html[data-theme='dark']) :global(.card.sky-day) {
		--sky-top: #2e2745;
		--sky-mid: #6b4553;
		--sky-bot: #b2684b;
		--ink: #fdf2e6;
		--ink-soft: rgba(253, 242, 230, 0.76);
		--hill-1: rgba(20, 14, 32, 0.42);
		--hill-2: rgba(14, 9, 24, 0.6);
		--glass: rgba(255, 255, 255, 0.14);
		--glass-line: rgba(255, 255, 255, 0.22);
		--btn-bg: rgba(255, 255, 255, 0.16);
		--btn-line: rgba(253, 242, 230, 0.28);
		--dot: #ffb27a;
		--vignette: rgba(18, 10, 26, 0.24);
	}

	/* Шапка стоит на небе, поэтому её краски берём из палитры — но только пока сцена жива.
	   У свёрнутого блока неба нет, и текст обязан вернуться к цветам темы, иначе светлая
	   краска ночи оказалась бы на светлой карточке. */
	:global(.card:not(.collapsed).sky-day) :global(.card-head h2),
	:global(.card:not(.collapsed).sky-day) :global(.card-head .fold),
	:global(.card:not(.collapsed).sky-day) :global(.card-head .head-btn),
	:global(.card:not(.collapsed).sky-night) :global(.card-head h2),
	:global(.card:not(.collapsed).sky-night) :global(.card-head .fold),
	:global(.card:not(.collapsed).sky-night) :global(.card-head .head-btn) {
		color: var(--ink);
		transition: color var(--dur-base) var(--ease);
	}
	:global(.card:not(.collapsed).sky-day) :global(.card-head h2 svg),
	:global(.card:not(.collapsed).sky-night) :global(.card-head h2 svg) {
		color: var(--ink-soft);
	}

	/* ── Чип состояния в шапке ────────────────────────────────── */
	.state {
		display: inline-flex;
		align-items: center;
		gap: var(--sp-3);
		padding: 3px 9px 3px 8px;
		border-radius: 999px;
		background: var(--glass);
		border: 1px solid var(--glass-line);
		backdrop-filter: blur(8px);
		color: var(--ink);
		font-size: var(--fs-sm);
		font-weight: 600;
		line-height: 1.2;
		white-space: nowrap;
		transition:
			background-color var(--dur-base) ease,
			border-color var(--dur-base) ease,
			color var(--dur-base) ease;
	}
	/* Свёрнутый блок: неба нет — чип красим обычными цветами темы */
	:global(.card.collapsed) .state {
		background: var(--card2);
		border-color: var(--border);
		color: var(--text);
	}
	.state .dot {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--dot);
		flex-shrink: 0;
	}
	:global(.card.collapsed) .state .dot {
		background: var(--dim);
	}
	/* Пока спит — точка мягко дышит вместе с ребёнком */
	.state.asleep .dot {
		animation: breathe 3.4s ease-in-out infinite;
	}
	.state .sep {
		opacity: 0.5;
		margin: 0 -1px;
	}
	/* Время тем же кеглем, что состояние, но плотнее: цифры важнее слова */
	.state .elapsed {
		font-weight: 700;
	}
	/* Узкий экран: точка в чипе — украшение, цвет и иконка модуля сами говорят состояние,
	   а место в шапке нужнее названию блока */
	@media (max-width: 360px) {
		.state .dot {
			display: none;
		}
		.state {
			padding-left: 9px;
		}
	}

	/* ════════════════════════════════════════════════════════════
	   Сцена: растянута по всей карточке и лежит под шапкой, поэтому
	   место под себя держит не она, а тело блока
	   ════════════════════════════════════════════════════════════ */
	.scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		isolation: isolate;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		/* Содержимое прижато к низу: там вся строка с таймером и кнопкой */
		justify-content: flex-end;
		padding: calc(var(--bleed-head-h) + var(--sp-2)) var(--sp-12) 8px;
		color: var(--ink);
		transition: color 600ms ease;
	}

	.layers {
		position: absolute;
		inset: 0;
		z-index: 0;
	}

	/* Небо — два слоя с прозрачностью: градиенты нельзя анимировать, а opacity можно */
	.plane {
		position: absolute;
		inset: 0;
		display: block;
		transition: opacity 800ms ease;
	}
	.plane.day {
		background: linear-gradient(180deg, var(--sky-top) 0%, var(--sky-mid) 58%, var(--sky-bot) 100%);
		opacity: 1;
	}
	.plane.night {
		background: linear-gradient(180deg, #0b1026 0%, #1a2150 56%, #383166 100%);
		opacity: 0;
	}
	.night .plane.day {
		opacity: 0;
	}
	.night .plane.night {
		opacity: 1;
	}

	/* ── Звёзды ───────────────────────────────────────────────── */
	.stars {
		position: absolute;
		inset: 0;
		opacity: 0;
		transition: opacity 900ms ease 120ms;
	}
	.night .stars {
		opacity: 1;
	}
	.stars i {
		position: absolute;
		left: var(--x);
		top: var(--y);
		width: var(--s);
		height: var(--s);
		border-radius: 50%;
		background: #fff;
		box-shadow: 0 0 4px rgba(255, 255, 255, 0.85);
		opacity: 0.75;
		animation: twinkle var(--tw) ease-in-out var(--dl) infinite alternate;
	}

	/* Падающая звезда: редкая, чтобы не отвлекать */
	.shoot {
		position: absolute;
		top: 26%;
		left: 78%;
		width: 42px;
		height: 1.5px;
		border-radius: 2px;
		background: linear-gradient(90deg, rgba(255, 255, 255, 0) 0%, #fff 100%);
		opacity: 0;
		transform: rotate(160deg);
	}
	.night .shoot {
		animation: shoot 11s ease-in 2.5s infinite;
	}

	/* ── Свет у горизонта и холмы ─────────────────────────────── */
	.horizon {
		position: absolute;
		left: -20%;
		right: -20%;
		bottom: -46px;
		height: 118px;
		background: radial-gradient(ellipse at 50% 100%, var(--horizon-glow) 0%, transparent 68%);
		transition: background 800ms ease;
	}
	.hill {
		position: absolute;
		bottom: 0;
		height: 40px;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		transition: background-color 800ms ease;
	}
	.hill.back {
		left: -18%;
		right: 34%;
		background: var(--hill-1);
	}
	.hill.front {
		left: 26%;
		right: -22%;
		height: 30px;
		background: var(--hill-2);
	}

	/* ── Солнце и луна: верхняя половина, ниже идёт строка с таймером ─ */
	.orb {
		position: absolute;
		left: 62%;
		top: var(--bleed-head-h);
		width: 36px;
		height: 36px;
		display: grid;
		place-items: center;
		transition:
			transform 950ms cubic-bezier(0.22, 0.7, 0.25, 1),
			opacity 700ms ease;
	}
	.sun {
		transform: translateY(0) scale(1);
		opacity: 1;
	}
	/* Уход за горизонт ровно на высоту сцены: светило не должно вылезать под таймер */
	.moon {
		transform: translateY(72px) scale(0.92);
		opacity: 0;
	}
	.night .sun {
		transform: translateY(72px) scale(0.9);
		opacity: 0;
		transition-delay: 0ms;
	}
	.night .moon {
		transform: translateY(0) scale(1);
		opacity: 1;
		transition-delay: 140ms;
	}

	.sun .core {
		width: 24px;
		height: 24px;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff6d8 0%, var(--sun-core) 62%, #f6a83c 100%);
		box-shadow:
			0 0 18px 6px var(--halo),
			0 0 40px 14px rgba(255, 190, 110, 0.35);
	}
	/* Лучи: конус, подрезанный маской по кругу — вращается медленно и почти незаметно */
	.sun .rays {
		position: absolute;
		inset: 0;
		margin: auto;
		width: 36px;
		height: 36px;
		border-radius: 50%;
		background: repeating-conic-gradient(var(--sun-ray) 0deg 2.2deg, transparent 2.2deg 30deg);
		-webkit-mask-image: radial-gradient(circle, transparent 42%, #000 58%, transparent 78%);
		mask-image: radial-gradient(circle, transparent 42%, #000 58%, transparent 78%);
		animation: spin 46s linear infinite;
	}

	.moon .core {
		width: 22px;
		height: 22px;
		border-radius: 50%;
		background:
			radial-gradient(circle at 34% 38%, rgba(122, 112, 146, 0.22) 0 15%, transparent 16%),
			radial-gradient(circle at 63% 56%, rgba(122, 112, 146, 0.18) 0 11%, transparent 12%),
			radial-gradient(circle at 46% 74%, rgba(122, 112, 146, 0.14) 0 8%, transparent 9%),
			radial-gradient(circle at 36% 32%, #fffbee 0%, #e6dfcd 100%);
		box-shadow:
			0 0 16px 5px var(--halo),
			0 0 38px 12px rgba(150, 138, 235, 0.3);
	}
	.moon .halo {
		position: absolute;
		inset: 0;
		margin: auto;
		width: 50px;
		height: 50px;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(214, 205, 255, 0.22) 0%, transparent 66%);
	}
	.night .moon .halo {
		animation: breathe 7s ease-in-out infinite;
	}

	.vignette {
		position: absolute;
		inset: 0;
		background: radial-gradient(ellipse at 50% 118%, transparent 42%, var(--vignette) 100%);
		transition: background 800ms ease;
	}

	/* ── Нижняя строка: цифры слева, кнопка справа ───────────── */
	/* wrap — страховка: если очень длинный таймер не встаёт рядом с кнопкой, кнопка уйдёт
	   на вторую строку, а не наедет на цифры */
	.row {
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
		color: var(--ink-soft);
		line-height: 1.25;
		transition: color 600ms ease;
	}
	.facts-title {
		font-size: var(--fs-base);
		font-weight: 700;
		color: var(--ink);
		transition: color 600ms ease;
	}
	/* Таймер живёт в UiTimer и знает только про --text: на небе краска своя */
	.scene :global(.timer) {
		color: var(--ink);
		text-shadow: 0 1px 12px rgba(0, 0, 0, 0.14);
		transition: color 600ms ease;
	}

	/* Кнопка делит нижнюю строку с таймером: действие справа, цифры слева.
	   margin-left: auto держит её у правого края и тогда, когда строка переносится */
	.cta {
		display: flex;
		justify-content: flex-end;
		flex-shrink: 0;
		margin-left: auto;
	}
	.cta :global(.btn) {
		backdrop-filter: blur(10px);
		box-shadow: 0 1px 10px rgba(0, 0, 0, 0.08);
		transition:
			background-color 600ms ease,
			border-color 600ms ease,
			color 600ms ease;
	}
	.cta :global(.btn-ghost) {
		background: var(--glass);
		border: 1px solid var(--glass-line);
		color: var(--ink);
	}
	/* «Проснулся» — главное действие, но тоже стеклянное: небо просвечивает сквозь кнопку,
	   её выделяет плотная подложка и рамка, а не сплошная заливка */
	.cta :global(.btn-primary) {
		background: var(--btn-bg);
		border: 1px solid var(--btn-line);
		color: var(--ink);
	}

	/* Узкий экран: восемь символов крупным кеглем (11:07:00) не встают рядом с кнопкой в одну
	   строку. Ужимаем поле сцены до 12px, снимаем декоративную иконку с кнопки (−24px) и берём
	   таймер на шаг мельче — 34px, всё равно крупнее прежних 32px. Запас нужен ещё и потому, что
	   на десктопе полоса прокрутки отнимает у страницы ~15px ширины. Оба состояния берут один
	   размер: переключение сна и бодрствования не должно менять кегль.

	   Размер задаёт UiTimer инлайном, поэтому здесь нужен !important — единственное место,
	   где он оправдан. */
	@media (max-width: 380px) {
		.scene {
			padding-left: var(--sp-5);
			padding-right: var(--sp-5);
		}
		.scene :global(.timer) {
			font-size: 34px !important;
		}
		.cta :global(.btn svg) {
			display: none;
		}
		/* Кнопка тоже поджимается: на 320px с классической полосой прокрутки восьмизначный
		   таймер («11:07:01») и «Проснулась» расходятся по ширине на считаные пиксели */
		.cta :global(.btn) {
			padding-left: var(--sp-4);
			padding-right: var(--sp-4);
		}
	}

	/* ── Анимации ─────────────────────────────────────────────── */
	@keyframes twinkle {
		from {
			opacity: 0.22;
			transform: scale(0.82);
		}
		to {
			opacity: 0.95;
			transform: scale(1.15);
		}
	}
	@keyframes breathe {
		0%,
		100% {
			opacity: 0.72;
			transform: scale(1);
		}
		50% {
			opacity: 1;
			transform: scale(1.06);
		}
	}
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
	@keyframes shoot {
		0% {
			opacity: 0;
			transform: rotate(160deg) translateX(0);
		}
		4% {
			opacity: 0.9;
		}
		12% {
			opacity: 0;
			transform: rotate(160deg) translateX(-160px);
		}
		100% {
			opacity: 0;
			transform: rotate(160deg) translateX(-160px);
		}
	}

	/* Кому движение мешает — небо просто стоит нужного цвета, без мерцаний и восходов */
	@media (prefers-reduced-motion: reduce) {
		.orb,
		.plane,
		.stars,
		.sun .rays,
		.stars i,
		.night .shoot,
		.night .moon .halo,
		.state.asleep .dot {
			transition: none !important;
			animation: none !important;
		}
	}
</style>
