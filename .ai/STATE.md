# AI State

## Сделано (кнопки: горизонтальный внутренний отступ ≥ вертикального воздуха)

- **Правило** в `src/lib/css/tokens.css`: `--btn-px-lg/md/sm/xs` = 18/16/12/10 + комментарий-обоснование.
  Вертикального padding у кнопок нет, высоту даёт `min-height`, поэтому «воздух» = (min-height − line-height)/2,
  и по бокам он не меньше, лучше чуть больше. Для растянутых сеткой (`flex: 1` / `grid 1fr`) — можно меньше.
- **`global.css`:** `.btn` 8 → `--btn-px-md` (16 при 48px/15.5px, воздух 12.8), `.btn-link` 8 → 16.
- **`ui/UiButton`** `.btn-sm` (48px, 13.5px → воздух 14.2) → 16; **`ui/UiChip`** `.chip` → 18, `.full` оставлен 4px
  намеренно: это grid-ячейка, «Смешанный» — 88px текста при 92px доступных на 390px.
- **Кнопки по контенту:** Feed `.mode-switch` 6→12, Symptoms `.add-chip`/`.own-pick` → 12, Meds `.take` → 16,
  Meds/Reminders `.repeat` → 18 (12 на узком в тесной паре с полем времени), ModuleList `.tool-btn`,
  ToolList `.panel-btn`, Settings `.menu-row`, DiaryPage `.sel-btn`/`.sel-link`/`.fchip`, DiaryRow `.sheet-actions`,
  `ui/UiTimerRow`, `ui/UiSection` pill, ToastHost `.act` → 12.
- Кнопки-иконки (`.icon-btn`, `.head-btn`, `.add-btn`, `.dots`, `.step`, `.own-x`) не трогали — отдельная задача.
  Заголовки `.head-toggle`/`.head-id` живут по полям карточки и шапки, это не кнопки-плашки.
- Проверено Playwright 320/360/390/430: padL против воздуха (`.btn` 16/12.8, `.btn-sm` 16/14.2, `.chip` 18/15.7),
  горизонтального скролла нет, переносов подписей не добавилось. `svelte-check` — 0 ошибок (2 старых a11y в UiModal).

## Следующий шаг

- Отступы у кнопок-иконок (40×40 в шапке, 32×32 в заголовках карточек) — их квадрат нельзя мерить тем же правилом.
