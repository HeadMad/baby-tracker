---
id: F-001
type: feature
status: done
title: Портирование прототипа в SvelteKit
created: 2026-12-08
closed: 2026-12-08
---

# F-001 — Портирование прототипа в SvelteKit

| | |
|---|---|
| **Статус** | ✅ готово |
| **Тип** | `feature` — Новая функциональность |
| **Создана** | 2026-12-08 |
| **Закрыта** | 2026-12-08 |
| **Коммиты** | `adde4c8` |

## Файлы

- [`src/routes/+layout.svelte`](../../../../src/routes/+layout.svelte)
- [`src/lib/svelte/ui/`](../../../../src/lib/svelte/ui/)
- [`src/lib/svelte/features/`](../../../../src/lib/svelte/features/)
- [`src/lib/svelte/pages/`](../../../../src/lib/svelte/pages/)
- [`src/lib/svelte/state/`](../../../../src/lib/svelte/state/)
- [`src/lib/js/`](../../../../src/lib/js/)

## Зачем

Был монолитный HTML-прототип. Его нельзя было развивать: вся логика в одном файле,
состояние в замыканиях, стили перемешаны с разметкой.

## Что сделано

Прототип разложен по атомарной архитектуре HeadMad: папка-контейнер на каждую сущность,
`index.js` как единственная точка входа, сквозные реэкспорты по слоям.

- **ui** — 9 атомов: `UiButton`, `UiCard`, `UiChip`, `UiIcon`, `UiSegmented`, `UiSheet`,
  `UiStepper`, `UiSwitch`, `UiTimer`. Знают только токены и свои пропсы.
- **features** — 11 карточек: сон, кормление, подгузник, купание, лекарства, симптомы,
  прикорм, вода, заметки, шапка ребёнка, нижние вкладки.
- **widgets** — `NoiseSheet`, `RemindersSheet`, `ToastHost`.
- **pages** — `ChildPage`, `MomPage`, `DiaryPage`, `SettingsPage`.
- **state** — `trackerState`, `clockState`, `toastState`, `noiseState` (синглтоны на рунах).
- **js** — чистая логика без единого импорта из Svelte: `Date`, `Format`, `Id`, `Storage`,
  `Db`, `Diary`, `Report`, `Noise`, `Icons`.

Ключевые решения: таймеры считаются от абсолютной метки старта и общего `clockState.now`,
а не инкрементом; все операции с `localStorage` идут через `Storage` и являются no-op
вне браузера, поэтому пререндер не падает.

## Проверка

Собрано `BASE_PATH= npm run build`, прогнано в headless Chromium: 0 ошибок консоли,
все 4 вкладки открываются, запись события доходит до `localStorage`.
