# AI State

## Сделано (последняя задача: иконки + пакет мелких фич из бэклога)
- Иконка настроек: новая `sliders` (ручки эквалайзера) вместо шестерёнки — таб-бар, шапка
  пустых состояний детей/родителей, дефолт `iconOf`. `settings` оставлен для старых данных.
- Меню в шапке на страницах ребёнка и матери — вертикальные три точки (`moreVertical`).
- Дневник: новая `features/DiaryRow` — справа меню (⋮) с поповером: примечание (bottom sheet
  с textarea, текст мелким шрифтом под записью), редактировать (время/конец/объём/текст/продукты
  по наличию полей), удалить (с подтверждением в `UiSheet`).
- `Db.cleanEvent`: общее поле `note` (до 1000 символов) для всех коллекций ленты.
- `Diary.collectDayEvents`: у каждого события появилось `collection` — по нему правки/удаления.
- `TrackerState`: `moduleSettings`, `findRecord`, `updateRecord`, `removeRecord`;
  `breastToggle(side, dual)` — при `dual=false` старт одной груди закрывает вторую.
- Модуль «Кормление»: настройка `dual` («Кормить двумя одновременно», по умолчанию выкл).
- `FeedCard` таб «Бутылочка»: свитчер Грудное молоко/Смесь, строка пресетов 60/90/120,
  шаг ±10, текущее значение по нажатию → input, сброс иконкой, кнопка «Сохранить кормление».

## Изменённые файлы
- src/lib/js/{Db/db.js, Diary/diary.js, Icons/icons.js, Modules/modules.js} (+ схемы)
- src/lib/svelte/features/DiaryRow/* (новый модуль)
- src/lib/svelte/features/{FeedCard, HeaderModules, ModuleRow}/* , pages/{DiaryPage, ChildrenPage, ParentsPage}, AppTabBar
- src/lib/svelte/state/TrackerState/trackerState.svelte.js (+ схема)
- .gitignore (node_modules, .svelte-kit, build, .env), docs/TASKS.md

## Проверка
- `npm run check`: 0 errors (3 старых a11y-warning). `npm run build`: ok.

## Следующий шаг
- Проверить на устройстве: меню дневника, ручной ввод объёма, поведение двух грудей.
