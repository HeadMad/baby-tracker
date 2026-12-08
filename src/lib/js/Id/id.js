/** IdModule — генерация уникальных идентификаторов записей. */

let seq = 0;

/** Короткий уникальный id: время в base36 + счётчик + случайный хвост */
export function uid() {
	seq = (seq + 1) % 1296;
	const t = Date.now().toString(36);
	const c = seq.toString(36).padStart(2, '0');
	const r = Math.random().toString(36).slice(2, 7);
	return `${t}${c}${r}`;
}
