# AI State

## Сделано (текущая задача: беспокойство ребёнка вместо реакций в питании)
- `MealsCard` (родитель): реакции убраны полностью — только приёмы пищи (тип, продукты, метка
  «новый продукт») и кнопка добавления внизу списка.
- Новый модуль ребёнка `restlessness` — карточка `RestlessnessCard`:
  - чипы силы «Лёгкое / Среднее / Сильное» пишут эпизод одним касанием на текущее время,
    заметка (200 симв.) необязательна, список за сегодня с удалением.
  - зарегистрирован в `MODULE_TYPES` (блок child), в `defaultLayout` и в `ModuleRenderer`.
- Данные: `COLL.restless = 'restlessness'`, `RESTLESS` (mild/mid/strong), дефолт базы,
  `cleanEvent('restlessness')` (time + level + note), `childId` в списке привязки,
  `addRestlessness({level,note})` / `removeRestlessness(id)` в состоянии.
- Миграция раскладки: если в `db.layout.child` нет `restlessness`, модуль добавляется один раз
  при санитайзе — иначе у существующих пользователей карточка не появилась бы.
- Дневник: события беспокойства с корреляцией `causesFor(db, t)` — еда родителя и лекарства
  (мамы и малыша) за 30 минут…12 часов до эпизода; `causeLine` даёт строку «еда мамы: овсянка (11:00)».
  Ближайшая запись показывается как `guess` («возможно, лекарство мамы: Магний») отдельной строкой в `DiaryRow`.
- Отчёт педиатру: «Питание мамы: …» вместо реакций + «Беспокойство: Сильное в 14:00 (заметка) — до этого …».
  Реакции из ленты и отчёта убраны, `REACTION` остался только для чтения старых записей.
- `Stats`: счётчик и оформление для `restlessness`; `DiaryPage`: чип фильтра «Беспокойство».

## Изменённые файлы
- src/lib/svelte/features/RestlessnessCard/{RestlessnessCard.svelte, index.js, *schema.json}
- src/lib/svelte/features/{MealsCard/MealsCard.svelte, MealsCard.schema.json, ModuleRenderer/ModuleRenderer.svelte, DiaryRow/DiaryRow.svelte}
- src/lib/svelte/pages/DiaryPage/DiaryPage.svelte
- src/lib/svelte/state/TrackerState/trackerState.svelte.js
- src/lib/js/{Db/db.js, Modules/modules.js, Diary/diary.js, Report/report.js, Stats/stats.js}
- docs/TASKS.md

## Проверка
- `npm run check`: 0 errors (3 прежних a11y-warning). `npm run build`: ok.
- Node-прогон `collectDayEvents`: эпизод 14:00 видит овсянку (11:00), Витамин D (12:30), Магний (13:00),
  guess = «возможно, лекарство мамы: Магний». `cleanEvent` чистит note и падает в `mid` на мусорном уровне.
- `defaultLayout().child` = sleep, feed, diaper, bath, meds, symptoms, restlessness.

## Следующий шаг
- Проверить в браузере: миграция раскладки у существующей базы (карточка появляется), ввод эпизода,
  строка «возможно, …» в дневнике.
