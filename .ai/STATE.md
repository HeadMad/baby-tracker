# AI State

## Сделано (последняя задача: пакет правок дневника)
- `DiaryRow`: форма правки — начало/окончание в одной строке, лейблы над левым краем
  (`padding-left: 2px`); остальные поля столбиком без разделителей (`.form` gap);
  окончание подтягивается за началом (`$effect` + страховка в `saveEdit`);
  приём пищи — `select` из `MEAL` + время в одной строке.
- `DiaryRow`: примечание свёрнуто до 3 строк (`-webkit-line-clamp`), раскрытие тапом,
  сворачивание по `pointerdown` вне заметки.
- `DiaryRow`: `.sheet-actions :global(.btn)` — одна высота `var(--tap)`, `primary`
  с прозрачной рамкой для совпадения с `ghost`.
- `UiMenu`: `.menu` z-index 40 → `var(--z-pop)`, иначе меню последней записи под таб-баром.
- `DiaryPage`: вкладки «Сегодня» (подпись = Сегодня/Вчера/8 дек.) и «За неделю»;
  счётчики-карточки → компактные чипы-фильтры (мультивыбор) для ленты и для графиков;
  отчёт для педиатра вынесен иконкой в шапку экрана и открывается в `UiSheet`
  с копированием; карточка отчёта из вкладки убрана.

## Изменённые файлы
- src/lib/svelte/features/DiaryRow/{DiaryRow.svelte, DiaryRow.schema.json}
- src/lib/svelte/pages/DiaryPage/DiaryPage.svelte
- src/lib/svelte/ui/UiMenu/UiMenu.svelte
- docs/TASKS.md

## Проверка
- `npm run check`: 0 errors (3 старых a11y-warning в UiModal/UiCard). `npm run build`: ok.

## Следующий шаг
- Проверить на устройстве клипы примечаний, z-index поповера и чипы-фильтры на тач-экране.
