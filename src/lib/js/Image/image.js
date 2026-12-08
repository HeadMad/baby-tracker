/**
 * ImageModule — локальная работа с картинками профиля.
 *
 * Аватарки пока не загружаются на сервер: файл превращается в blob-ссылку
 * (URL.createObjectURL) и она сохраняется в профиле. Ссылка живёт, пока жив
 * документ, поэтому после перезагрузки аватарка пропадает и UiAvatar рисует
 * иконку по умолчанию — это честное поведение заглушки. Когда появится
 * Supabase Storage, поменяется только тело toAvatarUrl(): останется вернуть
 * уже серверный URL.
 *
 * Модуль не знает о Svelte и не трогает базу — только файлы и ссылки.
 */

/** Максимальный размер файла: больше в localStorage всё равно не влезет */
export const AVATAR_LIMIT = 4 * 1024 * 1024;

/** Файл → blob-ссылка. Пусто, если файла нет или браузер не дал ссылку */
export function toAvatarUrl(file) {
	if (!file) return '';
	try {
		return URL.createObjectURL(file);
	} catch {
		return '';
	}
}

/** Освободить ссылку: вызывается, когда аватарку заменили или профиль удалили */
export function releaseAvatarUrl(url) {
	if (typeof url === 'string' && url.startsWith('blob:') && typeof URL !== 'undefined') {
		try {
			URL.revokeObjectURL(url);
		} catch {
			/* ссылка уже мертва — нечего освобождать */
		}
	}
}

/** Похоже ли значение на картинку (blob-ссылка, data-url или http) */
export function isImage(value) {
	return typeof value === 'string' && /^(blob:|data:image\/|https?:\/\/)/.test(value);
}

/** Картинка ли это по типу файла и не слишком ли он большой */
export function checkAvatarFile(file) {
	if (!file) return { ok: false, error: 'Файл не выбран' };
	if (!String(file.type || '').startsWith('image/')) return { ok: false, error: 'Нужна картинка' };
	if (file.size > AVATAR_LIMIT) return { ok: false, error: 'Файл больше 4 МБ' };
	return { ok: true, error: null };
}
