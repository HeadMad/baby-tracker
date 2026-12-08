// Приложение статическое (GitHub Pages): серверного рендера нет,
// все данные живут в localStorage, поэтому ssr выключен, а страницы пререндерятся в HTML-оболочки.
export const prerender = true;
export const ssr = false;
export const trailingSlash = 'always';
