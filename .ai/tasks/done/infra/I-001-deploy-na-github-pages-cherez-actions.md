---
id: I-001
type: infra
status: done
title: Деплой на GitHub Pages через Actions
created: 2026-12-08
closed: 2026-12-08
---

# I-001 — Деплой на GitHub Pages через Actions

| | |
|---|---|
| **Статус** | ✅ готово |
| **Тип** | `infra` — Сборка, деплой, CI, зависимости, окружение |
| **Создана** | 2026-12-08 |
| **Закрыта** | 2026-12-08 |
| **Коммиты** | `adde4c8` |

## Файлы

- [`.github/workflows/deploy.yml`](../../../../.github/workflows/deploy.yml)
- [`svelte.config.js`](../../../../svelte.config.js)
- [`package.json`](../../../../package.json)

## Зачем

Статический сайт с пререндером логично держать на GitHub Pages: бесплатно, HTTPS из коробки,
не нужен сервер.

## Что сделано

- `@sveltejs/adapter-static` с `fallback: '404.html'`.
- `src/routes/+layout.js`: `prerender = true`, `ssr = false`, `trailingSlash = 'always'`
  (последнее обязано, чтобы `/mom/index.html` открывался по `/mom/`).
- Workflow: `npm ci` → сборка → `upload-pages-artifact` → `deploy-pages`.
- Права ужаты до `pages: write` и `id-token: write`, токены в CI не хардкодятся:
  используется встроенный `GITHUB_TOKEN`.

## Проверка

Прогон завершился `completed/success`, сайт открылся по адресу Pages.
