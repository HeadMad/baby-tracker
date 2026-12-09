# AI State

## Сделано (последняя задача: нормальная сортировка модулей)
- `ModuleList.svelte`: сортировка переписана на «живую» перестановку массива + `animate:flip`
  (`svelte/animate`) и `flushSync`. Убраны `--off`, `offsetFor`, `targetFor`, `commit` с задержкой.
- Индекс вставки считается по середине чужих слотов (`offsetTop/offsetHeight`, без transform).
- Строка под пальцем едет через prop `lift`; на отпускании — короткий доводчик (180ms).
- Слот `<li class="slot">` держит разделитель, `z-index` и FLIP; `ModuleRow` корень — `<div class="mod">`.
- Спойлеры сворачиваются на grab с `flushSync()` до замера раскладки (был баг: мерились старые высоты).
- Одна галочка завершения сортировки слева в шапке блока.

## Изменённые файлы
- src/lib/svelte/features/ModuleList/ModuleList.svelte
- src/lib/svelte/features/ModuleRow/ModuleRow.svelte

## Проверка
- `npm run check`: 0 errors (3 старых warning в UiModal/UiCard).

## Следующий шаг
- Проверить перетаскивание на тач-устройстве (pointer events) и при длинном списке.
