# Tasks & Backlog

## Активные задачи
- [ ] Проверить на устройстве вкладку «Бутылочка»: свитчер молоко/смесь, ширину кнопки сохранения.

## Сделано
- [x] Модуль «Кормление» (`FeedCard`), вкладка «Бутылочка»:
  - «Грудное молоко» / «Смесь» — кастомный свитчер `UiToggle` (подписи по бокам крупным текстом,
    активная яркая, неактивная приглушённая; бегунок с иконкой, меняющейся по положению).
  - «Сохранить кормление» — отдельной строкой во всю ширину.
  - Объём: левая половина — `[-]` + крупное значение без подложки инпута (тап = ручной ввод) + `[+]`;
    правая половина — пресеты 60 / 90 / 120 ровно на три равные колонки. Кнопка сброса удалена.
- [x] Исправлен сломанный деплой: `UiToggle/index.js` теперь экспортирует default
  (из-за несовпадения экспорта сборка падала, Pages оставался на старой версии).
- [x] `static/sw.js`: `CACHE` → `malysh-v2`, старый кэш чистится в `activate()`.

## Бэклог
- [ ] Implement offline-first synchronization for baby tracking events
- [ ] Add export data feature (JSON/CSV) in settings
- [ ] Enhance push notifications for feeding reminders
- [ ] Dark theme support with automatic system detection
- [ ] Multi-baby profile switching support
- [ ] Weekly summary PDF report generation
