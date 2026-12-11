# AI State

## Сделано (текущая задача: раздел «Лекарства»)
- `MedsCard` переписан целиком:
  - форма: название, дозировка, `datetime-local` + «Регулярно» в одной строке; футер —
    «Отмена» и «Сохранить» на одной строке (`.actions` + `flex: 1`);
  - строка списка: название, `дозировка · ежедневно`, «Последний приём: сегодня 14:30»,
    «Следующий приём: завтра 08:00» (у разового исчезает после отметки, у серии считается `repeatFrom`);
  - кнопка-тумблер: «Принять» (контур, `--dim`) → «Принял» (`--accent-soft` + `check`),
    повторное нажатие открывает `UiSheet`-подтверждение «Отменить приём?»;
  - вместо иконки удаления — `UiMenu` (⋮): Редактировать / Дублировать / Удалить,
    `bind:open` через геттер/сеттер по `menuId`; удаление тоже через подтверждение.
- Модель препарата: `cleanEvent` для `medsChild/medsParent` пишет `time` (пусто у старых записей) и `repeat`.
- `trackerState`: `addMed({name,dose,time,repeat})`, новые `updateMed`, `duplicateMed` (копия, время +1 ч),
  `untakeMed` (снимает последнюю запись за сегодня) — все экспортированы.
- Дневник: баг «Малыш · Препарат, приём препарата» у родителя. Причина — поиск шёл по
  `l.owner === 'mom' ? medsMom : medsChild`, а новые логи пишут `owner: 'parent'`.
  Добавлен `medSource(db, owner)` в `diary.js` (пустой `medsParent` не перекрывает `medsMom` для v1),
  им же пользуются лента, привязки к симптомам и отчёт.

## Изменённые файлы (эта задача)
- src/lib/svelte/features/MedsCard/{MedsCard.svelte, MedsCard.schema.json}
- src/lib/svelte/state/TrackerState/trackerState.svelte.js
- src/lib/js/{Db/db.js, Diary/diary.js, Report/report.js}

## Проверка
- `npm run check`: 0 errors (3 прежних a11y-warning). `npm run build`: ok.
- Node-прогон `collectDayEvents`: parent+medsParent → «Мама · Магний | 200 мг»;
  legacy `mom`+`medsMom` при пустом `medsParent` → «Мама · Фолиевая | 400 мкг».

## Следующий шаг
- Проверить в браузере: дублирование строки и правку времени, отмену приёма через подтверждение,
  вид «Регулярно» в форме на узком экране.
