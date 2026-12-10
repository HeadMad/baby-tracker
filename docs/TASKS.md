# Tasks & Backlog

## Активные задачи
- [ ] Проверить на устройстве новый макет вкладки «Бутылочка» в `FeedCard`.

## Сделано
- [x] Модуль «Кормление» (`FeedCard`):
  - Переключение между «Грудным молоком» и «Смесью» оформлено через единый свитчер (`UiSegmented`).
  - Кнопка «Сохранить кормление» вынесена на отдельную строку во всю ширину (`btn-block`).
  - Блок выставления объёма перекомпонован:
    - Левая половина строки: степпер `[-]` + крупное значение `[90 мл]` без подложки инпута (клик открывает редактирование) + степпер `[+]`.
    - Правая половина строки: пресеты 60, 90, 120 и кнопка сброса.

## Бэклог
- [ ] Implement offline-first synchronization for baby tracking events
- [ ] Add export data feature (JSON/CSV) in settings
- [ ] Enhance push notifications for feeding reminders
- [ ] Dark theme support with automatic system detection
- [ ] Multi-baby profile switching support
- [ ] Weekly summary PDF report generation
