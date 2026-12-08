---
id: I-002
type: infra
status: done
title: Кастомный домен baby-tracker.headmad.ru
created: 2026-12-08
closed: 2026-12-08
---

# I-002 — Кастомный домен baby-tracker.headmad.ru

| | |
|---|---|
| **Статус** | ✅ готово |
| **Тип** | `infra` — Сборка, деплой, CI, зависимости, окружение |
| **Создана** | 2026-12-08 |
| **Закрыта** | 2026-12-08 |
| **Коммиты** | `a9810ac` |

## Файлы

- [`static/CNAME`](../../../../static/CNAME)
- [`.github/workflows/deploy.yml`](../../../../.github/workflows/deploy.yml)
- [`README.md`](../../../../README.md)
- [`svelte.config.js`](../../../../svelte.config.js)

## Зачем

Проектный адрес `headmad.github.io/baby-tracker/` неудобно диктовать и он ломает установку
PWA: scope приложения оказывается в подпапке.

## Что сделано

- `static/CNAME` с именем домена — попадает в корень сборки и переключает Pages на домен.
- Workflow определяет базу путей сам: если есть `static/CNAME`, `BASE_PATH` уходит пустым
  (сайт в корне домена), иначе подставляется `/<repo>`. Приоритет у переменной `vars.BASE_PATH`.
- HTTPS принудительный, сертификат выдан GitHub.
- DNS: wildcard `*.headmad.ru` → `headmad.github.io`.

Побочный плюс схемы: переезд на другой домен — правка одной строки в `static/CNAME`,
workflow и все ссылки подстроятся сами, потому что пути строятся от `base` из `$app/paths`.

## Проверка

`http://` отдаёт 301 на `https://`, все маршруты 200, браузерная проверка по домену —
0 ошибок консоли, service worker активен, офлайн работает.
