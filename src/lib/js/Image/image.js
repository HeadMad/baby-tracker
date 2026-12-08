/**
 * ImageModule — локальная работа с картинками профиля.
 *
 * Аватарки не загружаются на сервер: файл уменьшается в браузере до 256×256
 * и сохраняется в профиле как data-url. Data-url живёт в localStorage вместе
 * с остальной базой, поэтому картинка переживает перезагрузку — в отличие от
 * blob-ссылки, которая умирает вместе с документом.
 *
 * 256 px и JPEG q0.82 дают 15–40 КБ на аватарку: даже семья из пяти профилей
 * занимает в localStorage меньше 200 КБ. Ограничение файла в 4 МБ оставлено
 * только на входе — сам он в хранилище не попадает.
 *
 * Когда появится Supabase Storage, поменяется только тело toAvatarDataUrl():
 * оно останется вернуть уже серверный URL. Модуль не знает о Svelte и не
 * трогает базу — только файлы, canvas и ссылки.
 */

/** Максимальный размер входного файла: больше в localStorage всё равно не влезет */
export const AVATAR_LIMIT = 4 * 1024 * 1024;

/** Сторона квадрата, в который ужимается аватарка */
export const AVATAR_SIZE = 256;

/** Качество JPEG: на 256 px разница с оригиналом уже не видна */
const AVATAR_QUALITY = 0.82;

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

/**
 * Похоже ли значение на картинку (blob-ссылка, data-url или http).
 * Blob-ссылка годится для показа здесь и сейчас, но не для хранения.
 */
export function isImage(value) {
	return typeof value === 'string' && /^(blob:|data:image\/|https?:\/\/)/.test(value);
}

/**
 * Годится ли значение для хранения в базе: blob-ссылки отбрасываем, потому что
 * после перезагрузки они указывают в никуда и вместо картинки остаётся битая <img>.
 */
export function isStoredImage(value) {
	return typeof value === 'string' && /^(data:image\/|https?:\/\/)/.test(value);
}

/** Картинка ли это по типу файла и не слишком ли он большой */
export function checkAvatarFile(file) {
	if (!file) return { ok: false, error: 'Файл не выбран' };
	if (!String(file.type || '').startsWith('image/')) return { ok: false, error: 'Нужна картинка' };
	if (file.size > AVATAR_LIMIT) return { ok: false, error: 'Файл больше 4 МБ' };
	return { ok: true, error: null };
}

/** Загрузить картинку по ссылке для canvas (createImageBitmap умеет не всё) */
function loadImage(url) {
	return new Promise((resolve) => {
		const img = new Image();
		img.onload = () => resolve(img);
		img.onerror = () => resolve(null);
		img.src = url;
	});
}

/**
 * Файл → квадратная миниатюра data-url. Картинка вписывается по центру (cover),
 * прозрачные места заливаются белым: canvas под JPEG прозрачность не хранит.
 *
 * Возвращает '' на любой сбой — вызывающий код показывает «Не удалось обработать».
 */
export async function toAvatarDataUrl(file, size = AVATAR_SIZE) {
	if (!file) return '';
	if (typeof document === 'undefined') return ''; // SSR: canvas нет, картинку не сделать

	const side = Math.max(32, Math.min(1024, Math.round(size) || AVATAR_SIZE));
	let source = null;
	let temporaryUrl = '';

	try {
		if (typeof createImageBitmap === 'function') {
			try {
				source = await createImageBitmap(file);
			} catch {
				source = null; // HEIC и прочее, что браузер не умеет в bitmap
			}
		}

		if (!source) {
			temporaryUrl = toAvatarUrl(file);
			if (!temporaryUrl) return '';
			source = await loadImage(temporaryUrl);
			if (!source) return '';
		}

		const sw = source.width;
		const sh = source.height;
		if (!sw || !sh) return '';

		const ratio = Math.max(side / sw, side / sh);
		const dw = Math.round(sw * ratio);
		const dh = Math.round(sh * ratio);

		const canvas = document.createElement('canvas');
		canvas.width = side;
		canvas.height = side;
		const ctx = canvas.getContext('2d');
		if (!ctx) return '';

		ctx.fillStyle = '#ffffff';
		ctx.fillRect(0, 0, side, side);
		ctx.imageSmoothingEnabled = true;
		ctx.imageSmoothingQuality = 'high';
		ctx.drawImage(source, Math.round((side - dw) / 2), Math.round((side - dh) / 2), dw, dh);

		const dataUrl = canvas.toDataURL('image/jpeg', AVATAR_QUALITY);
		return isStoredImage(dataUrl) ? dataUrl : '';
	} catch {
		return '';
	} finally {
		releaseAvatarUrl(temporaryUrl);
		if (source && typeof source.close === 'function') {
			try {
				source.close();
			} catch {
				/* bitmap уже закрыт */
			}
		}
	}
}
