# AI State

## Сделано (текущая задача: UiMultiSelect + питание мамы)
- Новый атом `UiMultiSelect` (`src/lib/svelte/ui/UiMultiSelect/`): селект с тегами.
  - Чипы выбранных значений внутри поля, у каждого крестик; поле открывает поповер по фокусу.
  - Ввод фильтрует варианты; Enter создаёт новый тег, если точного совпадения нет.
  - Пункт «Добавить свой вариант» открывает `UiModal`, значение добавляется тегом.
  - Опции поддерживают иконку (`icon`) и режим `multiple={false}` (одно значение).
  - Клавиатура: ↑/↓ по списку, Enter — выбрать, Esc — закрыть, Backspace — снять последний тег.
  - Наружу отдаёт `onchange(values)` и `oncreate(label, value)` для сохранения своих вариантов.
  - Экспортирован из `ui/index.js`, есть `index.js` + `UiMultiSelect.schema.json`.
- `MealsCard`:
  - Кнопка «Добавить приём пищи» перенесена вниз, под список приёмов (`.add-row`).
  - Вместо ряда тегов реакций — `UiMultiSelect` в режиме одного значения: «Без реакции»,
    «Сыпь», «Колики», «Изменился стул», «Спокойно» (+ иконки) и свои реакции из прошлых записей.
  - «Без реакции» очищает реакцию (`reaction: null`), своя подпись сохраняется как `custom`.
- Данные: `cleanEvent('meals')` принимает `reaction: 'custom'` + `reactionLabel` (≤40 симв.),
  `trackerState.setMealReaction(id, reaction, label)` сохраняет подпись, лента (`diary.js`)
  и отчёт (`report.js`) показывают свою реакцию вместо пустого ключа.
- `docs/TASKS.md`, `.ai/MAP.md` обновлены (`npm run ai:sync`).

## Изменённые файлы
- src/lib/svelte/ui/UiMultiSelect/{UiMultiSelect.svelte, index.js, UiMultiSelect.schema.json}
- src/lib/svelte/ui/index.js
- src/lib/svelte/features/MealsCard/{MealsCard.svelte, MealsCard.schema.json}
- src/lib/svelte/state/TrackerState/trackerState.svelte.js
- src/lib/js/Db/db.js, src/lib/js/Diary/diary.js, src/lib/js/Report/report.js
- docs/TASKS.md

## Проверка
- `npm run check`: 0 errors (3 прежних a11y-warning). `npm run build`: ok.
- В сборке: `combobox`, `ms-pop-`, «Без реакции» (чанк `eK-x_NY7.js`),
  «Своя реакция», «Добавить приём пищи» (чанк `Dg9XowSy.js`).

## Следующий шаг
- Проверить в браузере: создание своей реакции и её сохранение после перезагрузки.
- Фильтры дневника пока остались чипами со счётчиками — при переходе на `UiMultiSelect`
  счётчики уйдут, нужно решение пользователя.
