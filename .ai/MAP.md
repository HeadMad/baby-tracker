# MAP.md — ленивая карта проекта

Плоский список файлов `src/`. Нашёл нужную зону — открывай **только** эти файлы.
Ничего не сканировать: карта заменяет `find` и `ls -R`.

Правило контейнера: у каждой папки-сущности три файла —
`Имя.svelte` (или `имя.js`) — сама логика, `Имя.schema.json` — схема пропсов/функций,
`index.js` — реэкспорт (`export { default } from './Имя.svelte'`).
Импорт всегда через `index.js`.

---

## Корень

| Файл | Что делает |
|---|---|
| `src/app.html` | PWA-мета, иконки, тема по умолчанию, `lang="ru"` |

## `src/lib/css/` — стили

| Файл | Что делает |
|---|---|
| `index.css` | Точка сборки стилей: подключает четыре слоя по порядку |
| `tokens.css` | Переменные: `--sp-*`, `--r-*`, `--fs-*`, `--z-*`, `--tap` |
| `themes.css` | Палитры dark/light через `html[data-theme]` |
| `resets.css` | Сброс браузерных стилей |
| `global.css` | Глобальный каркас, примитивы, цветовые классы `.tone-*` |

## `src/lib/js/` — чистая логика (без Svelte)

| Файл | Что делает |
|---|---|
| `index.js` | Сквозной реэкспорт всех js-модулей |
| `Date/date.js` | Даты: `toIso`, `dateToStr`, `eventDay`, `repeatFrom`, `upcomingSlot`, `fmtDateHuman` |
| `Date/date.schema.json` | Схема функций и возвратов `Date` |
| `Date/index.js` | Реэкспорт `Date` |
| `Db/db.js` | Схема базы, `migrate`, санитайзеры `cleanEvent`/`cleanInstance`, `defaultLayout` |
| `Db/db.schema.json` | Схема базы и функций миграции |
| `Db/index.js` | Реэкспорт `Db` |
| `Diary/diary.js` | Сборка дневника: лента дня, группировка событий |
| `Diary/diary.schema.json` | Схема функций дневника |
| `Fold/fold.js` | Запоминание свёрнутости карточек в localStorage по id |
| `Fold/fold.schema.json` | Схема `Fold` |
| `Fold/index.js` | Реэкспорт `Fold` |
| `Format/format.js` | Форматирование чисел, длительностей, объёмов |
| `Format/format.schema.json` | Схема `Format` |
| `Format/index.js` | Реэкспорт `Format` |
| `Icons/icons.js` | Реестр SVG-иконок (без эмодзи) |
| `Icons/icons.schema.json` | Схема реестра иконок |
| `Icons/index.js` | Реэкспорт `Icons` |
| `Id/id.js` | Генерация `uid()` |
| `Id/id.schema.json` | Схема `Id` |
| `Id/index.js` | Реэкспорт `Id` |
| `Image/image.js` | Сжатие и хранение картинок (аватарки), проверка `isStoredImage` |
| `Image/image.schema.json` | Схема `Image` |
| `Image/index.js` | Реэкспорт `Image` |
| `Modules/modules.js` | Реестр типов модулей: блоки, иконки, схемы настроек, `typesFor`, `labelOf` |
| `Modules/modules.schema.json` | Схема реестра типов и полей настроек |
| `Modules/index.js` | Реэкспорт `Modules` |
| `Noise/noise.js` | Генерация белого шума через WebAudio |
| `Noise/noise.schema.json` | Схема `Noise` |
| `Noise/index.js` | Реэкспорт `Noise` |
| `Report/report.js` | Сборка отчёта для педиатра (текст в буфер) |
| `Report/report.schema.json` | Схема `Report` |
| `Report/index.js` | Реэкспорт `Report` |
| `Stats/stats.js` | Агрегаты для статистики: суммы, средние, интервалы |
| `Stats/index.js` | Реэкспорт `Stats` |
| `Storage/storage.js` | Обёртка `localStorage`, no-op вне браузера |
| `Storage/storage.schema.json` | Схема `Storage` |
| `Storage/index.js` | Реэкспорт `Storage` |
| `Theme/theme.js` | Тема dark/light/system, применение к `data-theme` |
| `Theme/theme.schema.json` | Схема `Theme` |
| `Theme/index.js` | Реэкспорт `Theme` |

## `src/lib/svelte/state/` — синглтоны состояния

| Файл | Что делает |
|---|---|
| `index.js` | Сквозной реэкспорт состояний |
| `ClockState/clockState.svelte.js` | Фабрика `createClockState()`: один тик 1с на приложение |
| `ClockState/clockState.svelte.schema.json` | Схема состояния часов |
| `ClockState/index.js` | Синглтон `clockState` |
| `TrackerState/trackerState.svelte.js` | Главное состояние: база, события, модули, напоминания, бэкап |
| `TrackerState/trackerState.svelte.schema.json` | Схема `trackerState` |
| `TrackerState/index.js` | Синглтон `trackerState` |
| `UiState/uiState.svelte.js` | UI-состояние: открытые модалки, настройки модуля, вкладка |
| `UiState/uiState.svelte.schema.json` | Схема `uiState` |
| `UiState/index.js` | Синглтон `uiState` |
| `ToastState/toastState.svelte.js` | Очередь тостов: `push`, автоскрытие |
| `ToastState/toastState.svelte.schema.json` | Схема `toastState` |
| `ToastState/index.js` | Синглтон `toastState` |
| `NoiseState/noiseState.svelte.js` | Белый шум: play/pause, громкость, таймер |
| `NoiseState/noiseState.svelte.schema.json` | Схема `noiseState` |
| `NoiseState/index.js` | Синглтон `noiseState` |

## `src/lib/svelte/ui/` — примитивы

| Файл | Что делает |
|---|---|
| `index.js` | Сквозной реэкспорт всех `Ui*` |
| `UiAvatar/UiAvatar.svelte` | Аватарка: эмодзи или картинка, размеры |
| `UiAvatar/UiAvatar.schema.json` | Схема пропсов |
| `UiAvatar/index.js` | Реэкспорт |
| `UiBars/UiBars.svelte` | Столбиковая диаграмма для статистики |
| `UiBars/UiBars.schema.json` | Схема пропсов |
| `UiBars/index.js` | Реэкспорт |
| `UiButton/UiButton.svelte` | Кнопка: варианты, иконка, `block` |
| `UiButton/UiButton.schema.json` | Схема пропсов |
| `UiButton/index.js` | Реэкспорт |
| `UiCard/UiCard.svelte` | Карточка модуля: заголовок, иконка, сворачивание по `cardId` |
| `UiCard/UiCard.schema.json` | Схема пропсов и сниппетов |
| `UiCard/index.js` | Реэкспорт |
| `UiChip/UiChip.svelte` | Чип-тег с тоном |
| `UiChip/UiChip.schema.json` | Схема пропсов |
| `UiChip/index.js` | Реэкспорт |
| `UiField/UiField.svelte` | Поле ввода с лейблом и подсказкой |
| `UiField/UiField.schema.json` | Схема пропсов |
| `UiField/index.js` | Реэкспорт |
| `UiIcon/UiIcon.svelte` | SVG-иконка из реестра по имени |
| `UiIcon/UiIcon.schema.json` | Схема пропсов |
| `UiIcon/index.js` | Реэкспорт |
| `UiMenu/UiMenu.svelte` | Выпадающее меню-поповер |
| `UiMenu/UiMenu.schema.json` | Схема пропсов |
| `UiMenu/index.js` | Реэкспорт |
| `UiModal/UiModal.svelte` | Модалка по центру: заголовок, тело, футер |
| `UiModal/UiModal.schema.json` | Схема пропсов и сниппетов |
| `UiModal/index.js` | Реэкспорт |
| `UiSegmented/UiSegmented.svelte` | Сегментированный переключатель |
| `UiSegmented/UiSegmented.schema.json` | Схема пропсов |
| `UiSegmented/index.js` | Реэкспорт |
| `UiSelect/UiSelect.svelte` | Выпадающий список значений |
| `UiSelect/UiSelect.schema.json` | Схема пропсов |
| `UiSelect/index.js` | Реэкспорт |
| `UiSheet/UiSheet.svelte` | Нижняя шторка: `bind:open`, `onclose`, сниппет `footer` |
| `UiSheet/UiSheet.schema.json` | Схема пропсов |
| `UiSheet/index.js` | Реэкспорт |
| `UiStepper/UiStepper.svelte` | Счётчик с «+» и «−» |
| `UiStepper/UiStepper.schema.json` | Схема пропсов |
| `UiStepper/index.js` | Реэкспорт |
| `UiSwitch/UiSwitch.svelte` | Свитч с `bind:checked` и колбэком `onChange` |
| `UiSwitch/UiSwitch.schema.json` | Схема пропсов |
| `UiSwitch/index.js` | Реэкспорт |
| `UiTimer/UiTimer.svelte` | Отображение времени от абсолютной метки старта |
| `UiTimer/UiTimer.schema.json` | Схема пропсов |
| `UiTimer/index.js` | Реэкспорт |

## `src/lib/svelte/features/` — самостоятельные блоки

| Файл | Что делает |
|---|---|
| `index.js` | Сквозной реэкспорт всех features |
| `AppHeader/AppHeader.svelte` | Шапка: дети, родители, колокольчик, меню «три точки» |
| `AppHeader/AppHeader.schema.json` | Схема пропсов |
| `AppHeader/index.js` | Реэкспорт |
| `AppTabBar/AppTabBar.svelte` | Нижние вкладки: дети, родители, дневник, настройки |
| `AppTabBar/AppTabBar.schema.json` | Схема пропсов |
| `AppTabBar/index.js` | Реэкспорт |
| `AuthModal/AuthModal.svelte` | Вход по коду на почту (локальная заглушка под синхронизацию) |
| `AuthModal/AuthModal.schema.json` | Схема пропсов |
| `AuthModal/index.js` | Реэкспорт |
| `AvatarPicker/AvatarPicker.svelte` | Выбор эмодзи-аватарки из сетки |
| `AvatarPicker/AvatarPicker.schema.json` | Схема пропсов |
| `AvatarPicker/index.js` | Реэкспорт |
| `BathCard/BathCard.svelte` | Модуль «Купание»: отметки с длительностью |
| `BathCard/BathCard.schema.json` | Схема пропсов |
| `BathCard/index.js` | Реэкспорт |
| `BellMenu/BellMenu.svelte` | Меню колокольчика: просроченные напоминания |
| `BellMenu/BellMenu.schema.json` | Схема пропсов |
| `BellMenu/index.js` | Реэкспорт |
| `ChildEditModal/ChildEditModal.svelte` | Редактирование ребёнка: имя, дата рождения, аватар |
| `ChildEditModal/ChildEditModal.schema.json` | Схема пропсов |
| `ChildEditModal/index.js` | Реэкспорт |
| `DiaperCard/DiaperCard.svelte` | Модуль «Подгузники»: тип и время |
| `DiaperCard/DiaperCard.schema.json` | Схема пропсов |
| `DiaperCard/index.js` | Реэкспорт |
| `FeedCard/FeedCard.svelte` | Модуль «Кормление»: грудь/бутылочка, таймер стороны |
| `FeedCard/FeedCard.schema.json` | Схема пропсов |
| `FeedCard/index.js` | Реэкспорт |
| `GenericCard/GenericCard.svelte` | Карточка универсального модуля-конструктора (список отметок) |
| `GenericCard/GenericCard.schema.json` | Схема пропсов |
| `GenericCard/index.js` | Реэкспорт |
| `HeaderModules/HeaderModules.svelte` | Рендер всех модулей блока `header` |
| `HeaderModules/HeaderModules.schema.json` | Схема пропсов |
| `HeaderModules/index.js` | Реэкспорт |
| `MealsCard/MealsCard.svelte` | Модуль «Питание»: приёмы пищи и порции |
| `MealsCard/MealsCard.schema.json` | Схема пропсов |
| `MealsCard/index.js` | Реэкспорт |
| `MedsCard/MedsCard.svelte` | Модуль «Лекарства»: курс, дозы, отметки приёма |
| `MedsCard/MedsCard.schema.json` | Схема пропсов |
| `MedsCard/index.js` | Реэкспорт |
| `ModuleList/ModuleList.svelte` | Список модулей блока в настройках: порядок перетаскиванием |
| `ModuleList/ModuleList.schema.json` | Схема пропсов |
| `ModuleList/index.js` | Реэкспорт |
| `ModuleRenderer/ModuleRenderer.svelte` | Диспетчер: `instance.type` → конкретная карточка |
| `ModuleRenderer/ModuleRenderer.schema.json` | Схема пропсов |
| `ModuleRenderer/index.js` | Реэкспорт |
| `ModuleRow/ModuleRow.svelte` | Строка модуля в настройках: свитч, стрелка, удаление |
| `ModuleRow/ModuleRow.schema.json` | Схема пропсов |
| `ModuleRow/index.js` | Реэкспорт |
| `ModuleSettingsForm/ModuleSettingsForm.svelte` | Форма настроек модуля, собранная из схемы полей |
| `ModuleSettingsForm/ModuleSettingsForm.schema.json` | Схема пропсов |
| `ModuleSettingsForm/index.js` | Реэкспорт |
| `ModuleSettingsHost/ModuleSettingsHost.svelte` | Хост настроек: аккордеон под строкой или модалка |
| `ModuleSettingsHost/ModuleSettingsHost.schema.json` | Схема пропсов |
| `ModuleSettingsHost/index.js` | Реэкспорт |
| `NotesCard/NotesCard.svelte` | Модуль «Заметки»: список с аккордеоном, шторка создания |
| `NotesCard/NotesCard.schema.json` | Схема пропсов |
| `NotesCard/index.js` | Реэкспорт |
| `ParentEditModal/ParentEditModal.svelte` | Редактирование родителя: имя, роль, аватар |
| `ParentEditModal/ParentEditModal.schema.json` | Схема пропсов |
| `ParentEditModal/index.js` | Реэкспорт |
| `RemindersCard/RemindersCard.svelte` | Типовой модуль «Напоминания»: список + шторка из трёх строк |
| `RemindersCard/RemindersCard.schema.json` | Схема пропсов |
| `RemindersCard/index.js` | Реэкспорт |
| `SleepCard/SleepCard.svelte` | Модуль «Сон»: старт/стоп, длительность от метки |
| `SleepCard/SleepCard.schema.json` | Схема пропсов |
| `SleepCard/index.js` | Реэкспорт |
| `SymptomsCard/SymptomsCard.svelte` | Модуль «Симптомы»: температура, свой симптом |
| `SymptomsCard/SymptomsCard.schema.json` | Схема пропсов |
| `SymptomsCard/index.js` | Реэкспорт |
| `WaterCard/WaterCard.svelte` | Модуль «Вода»: цель, стаканы, напоминание |
| `WaterCard/WaterCard.schema.json` | Схема пропсов |
| `WaterCard/index.js` | Реэкспорт |

## `src/lib/svelte/widgets/` — составные блоки

| Файл | Что делает |
|---|---|
| `index.js` | Сквозной реэкспорт виджетов |
| `HeaderModuleHost/HeaderModuleHost.svelte` | Хост модулей шапки: меню «три точки» и шторки |
| `HeaderModuleHost/HeaderModuleHost.schema.json` | Схема пропсов |
| `HeaderModuleHost/index.js` | Реэкспорт |
| `NoiseSheet/NoiseSheet.svelte` | Шторка белого шума: выбор звука, таймер, громкость |
| `NoiseSheet/NoiseSheet.schema.json` | Схема пропсов |
| `NoiseSheet/index.js` | Реэкспорт |
| `ToastHost/ToastHost.svelte` | Контейнер тостов поверх интерфейса |
| `ToastHost/ToastHost.schema.json` | Схема пропсов |
| `ToastHost/index.js` | Реэкспорт |

## `src/lib/svelte/pages/` — экраны

| Файл | Что делает |
|---|---|
| `index.js` | Сквозной реэкспорт страниц |
| `ChildrenPage/ChildrenPage.svelte` | Экран «Дети»: модули ребёнка из раскладки |
| `ChildrenPage/ChildrenPage.schema.json` | Схема пропсов |
| `ChildrenPage/index.js` | Реэкспорт |
| `ParentsPage/ParentsPage.svelte` | Экран «Родители»: модули родителя |
| `ParentsPage/ParentsPage.schema.json` | Схема пропсов |
| `ParentsPage/index.js` | Реэкспорт |
| `DiaryPage/DiaryPage.svelte` | Дневник: лента дня, отчёт для педиатра |
| `DiaryPage/DiaryPage.schema.json` | Схема пропсов |
| `DiaryPage/index.js` | Реэкспорт |
| `SettingsPage/SettingsPage.svelte` | Настройки: конструктор модулей, данные, синхронизация |
| `SettingsPage/SettingsPage.schema.json` | Схема пропсов |
| `SettingsPage/index.js` | Реэкспорт |

## `src/routes/` — маршруты

| Файл | Что делает |
|---|---|
| `+layout.js` | `prerender`, `ssr`, `trailingSlash` |
| `+layout.js.schema.json` | Схема настроек маршрута |
| `+layout.svelte` | Каркас: шапка, вкладки, тосты, шторки, регистрация SW |
| `+layout.schema.json` | Схема пропсов каркаса |
| `+page.svelte` | → `ChildrenPage` (`/`) |
| `+page.schema.json` | Схема страницы |
| `parent/+page.svelte` | → `ParentsPage` (`/parent/`) |
| `parent/+page.schema.json` | Схема страницы |
| `mom/+page.svelte` | Редирект на `/parent/` для старых закладок |
| `mom/+page.schema.json` | Схема страницы |
| `diary/+page.svelte` | → `DiaryPage` (`/diary/`) |
| `diary/+page.schema.json` | Схема страницы |
| `settings/+page.svelte` | → `SettingsPage` (`/settings/`) |
| `settings/+page.schema.json` | Схема страницы |

---

## Документация (читать ТОЛЬКО при работе с соответствующей зоной)

| Файл | Зона |
|---|---|
| `docs/MODULES.md` | Модули: реестр типов, схемы настроек, конструктор, раскладка |
| `docs/HEADER.md` | Шапка: аватары, колокольчик, меню, модули блока `header` |
| `docs/PROFILES.md` | Профили: дети, родители, активный ребёнок, аватарки |
| `docs/SYNC.md` | Синхронизация: Supabase, схема таблиц, очередь операций, RLS |
| `docs/TASKS.md` | Что закрыто по итерациям, что дальше, что отложено |

Остальное: архитектура и протокол — `CLAUDE.md`, состояние — `.ai/STATE.md`.
