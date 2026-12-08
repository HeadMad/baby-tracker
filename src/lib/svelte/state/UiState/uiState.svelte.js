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

	/** id модуля шапки, открытого шторкой; null — закрыто */
	let headerModuleId = $state(null);

	/** 'child' | 'parent' | 'auth' | null */
	let modal = $state(null);

	/** id редактируемого ребёнка/родителя; null — создание нового */
	let editingId = $state(null);

	const openModuleSettings = (id) => {
		moduleSettingsId = id;
	};

	const closeModuleSettings = () => {
		moduleSettingsId = null;
	};

	const openHeaderModule = (id) => {
		headerModuleId = id;
	};

	const closeHeaderModule = () => {
		headerModuleId = null;
	};

	const openChild = (id = null) => {
		editingId = id;
		modal = 'child';
	};

	const openParent = (id = null) => {
		editingId = id;
		modal = 'parent';
	};

	const openAuth = () => {
		modal = 'auth';
	};

	const close = () => {
		modal = null;
		editingId = null;
	};

	return {
		get moduleSettingsId() {
			return moduleSettingsId;
		},
		openModuleSettings,
		closeModuleSettings,

		get headerModuleId() {
			return headerModuleId;
		},
		openHeaderModule,
		closeHeaderModule,

		get modal() {
			return modal;
		},
		get editingId() {
			return editingId;
		},
		openChild,
		openParent,
		openAuth,
		close
	};
}
