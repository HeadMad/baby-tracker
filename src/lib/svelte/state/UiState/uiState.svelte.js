/**
 * UiState — транзиентное состояние интерфейса: что открыто поверх страницы.
 *
 * Отдельно от trackerState, потому что это не данные пользователя: закрыли
 * вкладку — модалки не нужны. Ничего не пишется в localStorage.
 *
 * Одна точка правды для всех оверлеев: модалки редактирования ребёнка и
 * родителя, авторизация, настройки модуля. Благодаря этому карточка на
 * странице и строка в настройках открывают одну и ту же форму.
 */

export default function createUiState() {
	/** id модуля, чьи настройки открыты в модалке; null — закрыто */
	let moduleSettingsId = $state(null);

	/** 'child' | 'parent' | 'auth' | 'share' | null */
	let modal = $state(null);

	/** id ребёнка, чьими настройками делимся; null — не выбран */
	let shareChildId = $state(null);

	/** id редактируемого ребёнка; null — создание нового. У родителя профиль один, ему id не нужен */
	let editingId = $state(null);

	const openModuleSettings = (id) => {
		moduleSettingsId = id;
	};

	const closeModuleSettings = () => {
		moduleSettingsId = null;
	};

	const openChild = (id = null) => {
		editingId = id;
		modal = 'child';
	};

	/* Родитель один на приложение: открывать нечего, кроме собственного профиля */
	const openParent = () => {
		editingId = null;
		modal = 'parent';
	};

	const openAuth = () => {
		modal = 'auth';
	};

	const openShare = (id) => {
		shareChildId = id;
		modal = 'share';
	};

	const close = () => {
		modal = null;
		editingId = null;
		shareChildId = null;
	};

	return {
		get moduleSettingsId() {
			return moduleSettingsId;
		},
		openModuleSettings,
		closeModuleSettings,

		get modal() {
			return modal;
		},
		get editingId() {
			return editingId;
		},
		get shareChildId() {
			return shareChildId;
		},
		openChild,
		openParent,
		openAuth,
		openShare,
		close
	};
}
