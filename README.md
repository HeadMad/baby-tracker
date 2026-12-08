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

Сайт живёт на **https://baby-tracker.headmad.ru/**.

`static/CNAME` содержит имя домена — он попадает в корень сборки и сообщает GitHub Pages,
куда привязывать сайт. Наличие этого файла автоматически переключает workflow на пустой
`BASE_PATH` (сайт в корне домена); без него сборка шла бы под `github.io/<repo>/`.

DNS: `baby-tracker` → `CNAME` → `headmad.github.io` (настроен wildcard `*.headmad.ru`).

При переезде на другой домен достаточно поправить `static/CNAME` — workflow и все ссылки
в приложении подстроятся сами, потому что пути строятся от `base` из `$app/paths`.
Переменная `BASE_PATH` в Settings → Variables нужна только для нестандартных случаев.

## Лицензия

Приватный проект.
