# Tasks & Backlog

## Активные задачи
- [ ] Проверить в браузере: селект реакции (своя подпись сохраняется после перезагрузки),
      положение кнопки добавления под списком приёмов.
- [ ] Решить судьбу фильтров дневника: чипы со счётчиками или `UiMultiSelect`.

## Сделано
- [x] `UiMultiSelect` — селект с тегами: чипы с крестиками, поповер по фокусу, фильтрация вводом,
      создание тега по Enter, пункт «Добавить свой вариант» через модалку, иконки в вариантах,
      режим одного значения, клавиатурная навигация, `onchange`/`oncreate` наружу.
- [x] `MealsCard`: кнопка «Добавить приём пищи» — внизу списка; реакции выбираются `UiMultiSelect`
      вместо громоздкого ряда тегов; «Без реакции» очищает реакцию; свои реакции копятся из записей.
- [x] Данные: `reaction: 'custom'` + `reactionLabel` в санитайзере, в состоянии, в ленте и отчёте.
- [x] Модуль «Кормление» (`FeedCard`): маркер последней груди (только при стоящих таймерах, тост
      со временем), длительность последнего кормления в плитке, плашка последнего кормления
      бутылочкой под вкладками, `contenteditable`-объём (до 9999), степперы до 400.
- [x] `UiToggle` — переиспользуемый компонент библиотеки (в карточке не используется).
- [x] Починен деплой: `UiToggle/index.js` экспортирует default; `sw.js` → `malysh-v2`.

## Бэклог
- [ ] Implement offline-first synchronization for baby tracking events
- [ ] Add export data feature (JSON/CSV) in settings
- [ ] Enhance push notifications for feeding reminders
- [ ] Dark theme support with automatic system detection
- [ ] Multi-baby profile switching support
- [ ] Weekly summary PDF report generation
