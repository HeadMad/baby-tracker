/**
 * IdbModule — низкоуровневая обёртка над IndexedDB: одно хранилище «ключ → значение».
 *
 * Приложение локальное: сеть не нужна, но данных становится больше, чем помещается в localStorage
 * (события за месяцы, картинки профилей в data-url). IndexedDB хранит структурные значения без
 * строковой сериализации и без лимита в 5 МБ, поэтому база переехала сюда.
 *
 * Хранилище одно (`kv`) и без индексов: приложению нужен не поиск по записям, а чтение базы
 * целиком при старте — коллекции (дети, родители, события) живут внутри одного документа.
 *
 * Вне браузера (SSR, пререндер, тесты) все операции становятся no-op, чтобы модули можно было
 * импортировать где угодно без падений.
 */

/** Имя базы IndexedDB. Версия 1 — первая, создаётся при первом открытии. */
export const IDB_NAME = 'baby_tracker';

/** Версия схемы IndexedDB. Поднимается только при изменении набора хранилищ. */
export const IDB_VERSION = 1;

/** Единственное хранилище: пары ключ → значение. */
export const IDB_STORE = 'kv';

/** @type {Promise<IDBDatabase|null>|null} */
let connection = null;

const hasIdb = () => {
	try {
		return typeof indexedDB !== 'undefined' && !!indexedDB;
	} catch {
		return false;
	}
};

/**
 * Открыть базу. Соединение кэшируется: одно на страницу.
 *
 * @returns {Promise<IDBDatabase|null>} null, если IndexedDB недоступен
 */
function connect() {
	if (connection) return connection;
	connection = new Promise((resolve, reject) => {
		if (!hasIdb()) {
			resolve(null);
			return;
		}
		const request = indexedDB.open(IDB_NAME, IDB_VERSION);
		request.onupgradeneeded = () => {
			const idb = request.result;
			if (!idb.objectStoreNames.contains(IDB_STORE)) idb.createObjectStore(IDB_STORE);
		};
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
		request.onblocked = () => reject(new Error('IndexedDB blocked'));
	}).catch(() => null);
	return connection;
}

/**
 * Выполнить одну транзакцию в хранилище.
 *
 * @param {IDBTransactionMode} mode
 * @param {(store: IDBObjectStore) => IDBRequest} run
 * @returns {Promise<any>} результат запроса или undefined при любой ошибке
 */
async function transact(mode, run) {
	const idb = await connect();
	if (!idb) return undefined;
	return new Promise((resolve) => {
		/** @type {any} */
		let result;
		try {
			const tx = idb.transaction(IDB_STORE, mode);
			const request = run(tx.objectStore(IDB_STORE));
			request.onsuccess = () => {
				result = request.result;
			};
			tx.oncomplete = () => resolve(result);
			tx.onerror = () => resolve(undefined);
			tx.onabort = () => resolve(undefined);
		} catch {
			resolve(undefined);
		}
	});
}

/**
 * Прочитать значение по ключу.
 *
 * @param {string} key
 * @returns {Promise<any>} значение или undefined, если ключа нет
 */
export function idbGet(key) {
	return transact('readonly', (store) => store.get(key));
}

/**
 * Записать значение по ключу (перезаписывает существующее).
 *
 * @param {string} key
 * @param {any} value любое структурно-клонируемое значение
 * @returns {Promise<boolean>}
 */
export async function idbSet(key, value) {
	const result = await transact('readwrite', (store) => store.put(value, key));
	return result !== undefined;
}

/**
 * Удалить ключ.
 *
 * @param {string} key
 * @returns {Promise<boolean>}
 */
export async function idbDel(key) {
	await transact('readwrite', (store) => store.delete(key));
	return true;
}

/**
 * Все ключи хранилища.
 *
 * @returns {Promise<string[]>}
 */
export async function idbKeys() {
	const result = await transact('readonly', (store) => store.getAllKeys());
	return Array.isArray(result) ? result : [];
}

/**
 * Очистить хранилище целиком.
 *
 * @returns {Promise<boolean>}
 */
export async function idbClear() {
	await transact('readwrite', (store) => store.clear());
	return true;
}
