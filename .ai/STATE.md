# AI State

## Сделано (текущая задача: зазоры в форме напоминания)
- `RemindersCard`, строка «когда» + «Регулярно»:
  - поле `.when` (`datetime-local`): отступы `0 var(--sp-5) 0 var(--sp-6)` — дата не липнет к левой рамке;
  - иконка пикера — отдельный псевдоэлемент, padding инпута её не двигает, поэтому
    `::-webkit-calendar-picker-indicator` получил `margin-left: var(--sp-3)`, собственный `padding: var(--sp-2)`,
    компенсирующий `margin-right: calc(-1 * var(--sp-2))` (кликабельная зона шире видимой), `border-radius: var(--r-sm)`
    и усиление opacity на hover;
  - кнопка `.repeat`: `gap` между иконкой и текстом `--sp-2` → `--sp-3`, боковой padding остался `--sp-5`.
- Плейсхолдер «Например, приём у педиатра» (витамин D убран — он в модуле лекарств).

## До этого (форма напоминания)
- Дата и время — один нативный `<input type="datetime-local">`, состояние `when` = `'YYYY-MM-DDTHH:MM'`;
  `save` разнимает его через `toIso(when.slice(0,10), when.slice(11,16))`, логика серии не тронута.
- `.row` = `grid minmax(0,1fr) auto`, «Регулярно» всегда в той же строке справа, равна полю по высоте (48px);
  на ≤380px строка не переносится, поджимаются отступы и шрифт.

## Изменённые файлы (эта задача)
- src/lib/svelte/features/RemindersCard/RemindersCard.svelte

## Проверка
- `npm run check`: 0 errors (3 прежних a11y-warning). `npm run build`: ok.

## Следующий шаг
- Глянуть на iOS Safari: у него иконка пикера — часть самого контрола, `::-webkit-calendar-picker-indicator`
  там не применяется, зазор даёт только padding поля.
