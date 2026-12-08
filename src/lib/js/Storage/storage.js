/**
 * StorageModule — безопасная обёртка над localStorage.
 * Вне браузера (SSR/пререндер) все операции становятся no-op, чтобы модули
 * можно было импортировать где угодно без падений.
 */

const hasLS = () => {
	try {
		return typeof localStorage !== 'undefined';
	} catch {
		return false;
	}
};

/** Прочитать JSON по ключу (null при отсутствии/ошибке) */
export function readJson(key) {
	if (!hasLS()) return null;
	try {
		const raw = localStorage.getItem(key);
		return raw ? JSON.parse(raw) : null;
	} catch {
		return null;
	}
}

/** Записать JSON по ключу. Возвращает true при успехе. */
export function writeJson(key, value) {
	if (!hasLS()) return false;
	try {
		localStorage.setItem(key, JSON.stringify(value));
		return true;
	} catch {
		return false;
	}
}

/** Прочитать строку */
export function readText(key) {
	if (!hasLS()) return null;
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

/** Записать строку */
export function writeText(key, value) {
	if (!hasLS()) return false;
	try {
		localStorage.setItem(key, value);
		return true;
	} catch {
		return false;
	}
}

/** Удалить ключ */
export function removeKey(key) {
	if (!hasLS()) return;
	try {
		localStorage.removeItem(key);
	} catch {
		/* no-op */
	}
}
