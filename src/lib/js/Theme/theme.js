/**
 * ThemeModule — тема оформления: тёмная, светлая или системная.
 *
 * Тема хранится строкой в настройках ('dark' | 'light' | 'system') и применяется
 * атрибутом data-theme на <html>: на нём завязаны все CSS-переменные.
 * «Системная» — не третья палитра, а указание спросить у ОС, поэтому resolve()
 * разворачивает её в конкретную тему, а watch() переключает, если в системе
 * поменяли оформление при открытом приложении.
 *
 * Модуль не знает о Svelte: это чистые функции поверх document и matchMedia.
 */

/** Порядок переключения по клику на иконку в шапке настроек */
export const THEME_ORDER = ['dark', 'light', 'system'];

/** Подписи и иконки — для кнопки в шапке и подсказок */
export const THEMES = {
	dark: { label: 'Тёмная', icon: 'moon' },
	light: { label: 'Светлая', icon: 'sun' },
	system: { label: 'Системная', icon: 'monitor' }
};

/** Следующая тема по кругу: тёмная → светлая → системная → тёмная */
export function nextTheme(theme) {
	const i = THEME_ORDER.indexOf(theme);
	return THEME_ORDER[(i + 1) % THEME_ORDER.length];
}

const prefersLight = () =>
	typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: light)').matches;

/** 'system' → фактическая палитра по настройке ОС; всё остальное — как есть */
export function resolveTheme(theme) {
	if (theme === 'system') return prefersLight() ? 'light' : 'dark';
	return theme === 'light' ? 'light' : 'dark';
}

/** Иконка для текущей темы: луна, солнышко или монитор */
export function themeIcon(theme) {
	return (THEMES[theme] || THEMES.dark).icon;
}

/** Применить тему к документу. Вне браузера — тихо ничего не делает */
export function applyTheme(theme) {
	if (typeof document === 'undefined') return resolveTheme(theme);
	const resolved = resolveTheme(theme);
	document.documentElement.dataset.theme = resolved;
	return resolved;
}

/**
 * Следить за сменой системной темы. Возвращает функцию отписки.
 * Нужен только для 'system': при других значениях подписка бесполезна.
 */
export function watchSystem(theme, onChange) {
	if (typeof matchMedia !== 'function') return () => {};
	const mq = matchMedia('(prefers-color-scheme: light)');
	const handler = () => {
		if (theme === 'system') onChange(resolveTheme(theme));
	};
	mq.addEventListener('change', handler);
	return () => mq.removeEventListener('change', handler);
}
