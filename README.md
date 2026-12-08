# Малыш — трекер новорождённого

Офлайн-трекер для молодых родителей: сон, кормления, подгузники, купание, лекарства, симптомы
ребёнка и питание, вода, лекарства, заметки мамы. Плюс генератор белого/розового/коричневого
шума и отчёт для педиатра.

**Данные не покидают устройство.** Никакого бэкенда, никакой аналитики: всё лежит в
`localStorage` браузера. Есть экспорт и импорт бэкапа в JSON.

Приложение ставится на домашний экран как PWA и работает без сети.

## Стек

SvelteKit 2 · Svelte 5 (runes) · Vite 6 · `adapter-static` · PWA (manifest + service worker).
Архитектура — атомарные контейнеры, [HeadMad/atomic-architecture](https://github.com/HeadMad/atomic-architecture).
Правила проекта и карта файлов — в [AGENT.md](./AGENT.md).

## Локальный запуск

```bash
npm install
npm run dev
```

## Сборка

```bash
# под проектный сайт: https://<user>.github.io/baby-tracker/
BASE_PATH=/baby-tracker npm run build

# под кастомный домен (например malysh.headmad.ru)
BASE_PATH= npm run build

npm run preview   # предпросмотр собранной версии
```

`BASE_PATH` — единственное, что отличает сборку под поддомен от сборки под `github.io`.
Все ссылки на статику строятся от `base` из `$app/paths`, поэтому хардкода путей в коде нет.

## Деплой

Пуш в `main` → GitHub Actions собирает проект и публикует `build/` на GitHub Pages
(`.github/workflows/deploy.yml`). Первый запуск требует, чтобы в
**Settings → Pages → Source** было выбрано **GitHub Actions**.

## Свой домен

1. В настройках DNS у `headmad.ru` добавить `CNAME` для выбранного поддомена
   (например `malysh` → `headmad.github.io`).
2. Положить файл `CNAME` с именем домена в `static/` — он попадёт в корень сборки.
3. В **Settings → Pages → Custom domain** указать домен и включить HTTPS.
4. В **Settings → Secrets and variables → Actions → Variables** создать `BASE_PATH`
   с пустым значением (или удалить — тогда workflow подставит `/<repo>`).

## Лицензия

Приватный проект.
