---
id: F-002
type: feature
status: done
title: PWA и офлайн-режим
created: 2026-12-08
closed: 2026-12-08
---

# F-002 — PWA и офлайн-режим

| | |
|---|---|
| **Статус** | ✅ готово |
| **Тип** | `feature` — Новая функциональность |
| **Создана** | 2026-12-08 |
| **Закрыта** | 2026-12-08 |
| **Коммиты** | `adde4c8` |

## Файлы

- [`static/manifest.webmanifest`](../../../../static/manifest.webmanifest)
- [`static/sw.js`](../../../../static/sw.js)
- [`static/icons/`](../../../../static/icons/)
- [`src/routes/+layout.svelte`](../../../../src/routes/+layout.svelte)
- [`src/app.html`](../../../../src/app.html)

## Зачем

Трекером пользуются одной рукой, стоя над кроваткой, часто без сети. Приложение должно
открываться мгновенно и работать офлайн.

## Что сделано

- Манифест: `standalone`, `start_url: .`, `scope: .`, три иконки включая maskable.
- Свой `sw.js` со тремя стратегиями: навигация — network-first с откатом в кеш,
  `/_app/immutable/*` — cache-first (имена хешированные), остальное — stale-while-revalidate.
- Регистрация только в продакшене и со scope `${base}/`, чтобы не ломать dev.
- `.nojekyll` в `static/` — без него GitHub Pages съедает папку `_app`.

## Проверка

В headless Chromium: service worker взял контроль над страницей, затем `set_offline(true)`
и `reload()` — приложение отрисовалось из кеша. Это главное, что стоило проверять вживую.
