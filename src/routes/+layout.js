// Приложение статическое (GitHub Pages): серверного рендера нет, все данные живут в IndexedDB,
// поэтому ssr выключен, а страницы пререндерятся в HTML-оболочки.
export const prerender = true;
export const ssr = false;
export const trailingSlash = 'always';

/**
 * Загрузка приложения: сначала поднимаем хранилище, потом состояние.
 *
 * IndexedDB асинхронна, а состояние — синхронные руны, которые создаются при импорте. Поэтому
 * порядок такой: переносим унаследованный localStorage, читаем базу в память, и только затем
 * наполняем сторы. Load выполняется до первой отрисовки, так что интерфейс сразу видит реальные
 * данные — без пустого экрана, без мигания дефолтом и без риска затереть базу дефолтом.
 */
export async function load() {
	const { hydrateStorage } = await import('$lib/js/Storage/index.js');
	await hydrateStorage();

	const { trackerState, noiseState } = await import('$lib/svelte/state/index.js');
	trackerState.hydrate();
	noiseState.hydrate();

	return {};
}
