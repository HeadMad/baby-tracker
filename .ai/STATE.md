# AI State

## Сделано (текущая задача: свитчер молоко/смесь в FeedCard)
- Найдена причина, что правки не доезжали до сайта: деплой `d79a960` падал на сборке —
  `src/lib/svelte/ui/UiToggle/index.js` экспортировал именованный `UiToggle`, а в `FeedCard`
  импортируется default (`import UiToggle from ...`). Сборка падала, GitHub Pages оставался
  на сборке от `90feb15`.
- `UiToggle/index.js`: `export { default } from './UiToggle.svelte';` — как у остальных атомов.
- `UiToggle.svelte` переработан: сетка `1fr auto 1fr`, подписи `--fs-md` (активная — яркая и 700),
  дорожка 56×32 с бегунком 24px и иконкой (грудь / бутылочка), фон трека `--accent-soft`,
  фокус-кольцо для клавиатуры, `-webkit-tap-highlight-color: transparent`.
- `static/sw.js`: `CACHE` поднят до `malysh-v2`, чтобы старый кэш вычистился при activate.
- `FeedCard`: `UiToggle` вместо `UiSegmented` в блоке содержимого, кнопки пресетов 60/90/120
  делят правую половину строки ровно на 3 колонки, кнопка сброса удалена,
  «Сохранить кормление» — отдельной строкой во всю ширину.

## Изменённые файлы
- src/lib/svelte/ui/UiToggle/{UiToggle.svelte, index.js}
- src/lib/svelte/features/FeedCard/FeedCard.svelte
- static/sw.js

## Проверка
- `npm run check`: 0 errors (3 старых a11y-warning). `npm run build`: ok, `is-right` в чанке.

## Следующий шаг
- Дождаться зелёного деплоя и проверить вкладку «Бутылочка» на устройстве
  (при старом кэше — жёсткое обновление страницы).
