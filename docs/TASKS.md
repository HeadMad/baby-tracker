# Tasks & Backlog

## Активные задачи
- [ ] Проверить на устройстве вкладку «Бутылочка»: радиокнопки содержимого, ширину кнопки сохранения.

## Сделано
- [x] Модуль «Кормление» (`FeedCard`), вкладка «Бутылочка»:
  - «Грудное молоко» / «Смесь» — радиокнопки в одну строку; активная опция ярче и жирнее,
    неактивная потухшая, индикатор красится в акцент.
  - «Сохранить кормление» — отдельной строкой во всю ширину.
  - Объём: левая половина — `[-]` + крупное значение без подложки инпута (тап = ручной ввод) + `[+]`;
    правая половина — пресеты 60 / 90 / 120 ровно на три равные колонки. Кнопки сброса нет.
- [x] Компонент `UiToggle` оставлен в библиотеке как переиспользуемый, в карточке не используется.
- [x] Исправлен сломанный деплой: `UiToggle/index.js` экспортирует default (сборка больше не падает).
- [x] `static/sw.js`: `CACHE` → `malysh-v2`, старый кэш чистится в `activate()`.

## Бэклог
- [ ] Implement offline-first synchronization for baby tracking events
- [ ] Add export data feature (JSON/CSV) in settings
- [ ] Enhance push notifications for feeding reminders
- [ ] Dark theme support with automatic system detection
- [ ] Multi-baby profile switching support
- [ ] Weekly summary PDF report generation
