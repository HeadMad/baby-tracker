/**
 * NoiseModule — генератор белого/розового/коричневого шума на Web Audio API.
 *
 * Фабрика создаёт независимый движок: буфер шума генерируется один раз на тип,
 * проигрывается в цикле через lowpass-фильтр и GainNode. Все операции идемпотентны,
 * поэтому двойной клик по «Включить» не создаёт второй источник звука.
 */

const BUFFER_SECONDS = 4;

/** Заполнение буфера шумом нужного спектра */
function fill(buffer, kind) {
	const data = buffer.getChannelData(0);
	const n = data.length;

	if (kind === 'white') {
		for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
		return;
	}

	if (kind === 'pink') {
		// Paul Kellet: розовый шум −3 дБ/октава (похож на дождь)
		let b0 = 0,
			b1 = 0,
			b2 = 0,
			b3 = 0,
			b4 = 0,
			b5 = 0,
			b6 = 0;
		for (let i = 0; i < n; i++) {
			const white = Math.random() * 2 - 1;
			b0 = 0.99886 * b0 + white * 0.0555179;
			b1 = 0.99332 * b1 + white * 0.0750759;
			b2 = 0.969 * b2 + white * 0.153852;
			b3 = 0.8665 * b3 + white * 0.3104856;
			b4 = 0.55 * b4 + white * 0.5329522;
			b5 = -0.7616 * b5 - white * 0.016898;
			data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
			b6 = white * 0.115926;
		}
		return;
	}

	// brown: интегрированный белый шум — «глубокий гул» −6 дБ/октава
	let last = 0;
	for (let i = 0; i < n; i++) {
		const white = Math.random() * 2 - 1;
		last = (last + 0.02 * white) / 1.02;
		data[i] = last * 3.5;
	}
}

/** Нормализация по пику, чтобы типы шума были сопоставимы по громкости */
function normalize(buffer, peak) {
	const data = buffer.getChannelData(0);
	let max = 0;
	for (let i = 0; i < data.length; i++) max = Math.max(max, Math.abs(data[i]));
	if (max === 0) return;
	const k = peak / max;
	for (let i = 0; i < data.length; i++) data[i] *= k;
}

export function createNoiseEngine() {
	/** @type {AudioContext|null} */
	let ctx = null;
	let gain = null;
	let filter = null;
	let source = null;
	/** @type {Record<string, AudioBuffer>} */
	const cache = {};

	let kind = 'white';
	let volume = 0.6;
	let playing = false;

	function ensureCtx() {
		if (ctx) return ctx;
		const AC = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
		if (!AC) return null;
		ctx = new AC();
		gain = ctx.createGain();
		gain.gain.value = volume;
		filter = ctx.createBiquadFilter();
		filter.type = 'lowpass';
		filter.frequency.value = kind === 'brown' ? 900 : 8000;
		filter.connect(gain);
		gain.connect(ctx.destination);
		return ctx;
	}

	function getBuffer() {
		if (!ensureCtx()) return null;
		if (!cache[kind]) {
			const buffer = ctx.createBuffer(1, ctx.sampleRate * BUFFER_SECONDS, ctx.sampleRate);
			fill(buffer, kind);
			normalize(buffer, kind === 'brown' ? 0.9 : 0.6);
			cache[kind] = buffer;
		}
		return cache[kind];
	}

	function stopSource() {
		if (!source) return;
		try {
			source.onended = null;
			source.stop();
			source.disconnect();
		} catch {
			/* no-op */
		}
		source = null;
	}

	function startSource() {
		if (!ensureCtx()) return;
		if (ctx.state === 'suspended') ctx.resume();
		stopSource();
		source = ctx.createBufferSource();
		source.buffer = getBuffer();
		source.loop = true;
		source.connect(filter);
		source.start();
		playing = true;
	}

	/** Включить шум текущего типа */
	function play() {
		if (playing) return true;
		startSource();
		return playing;
	}

	/** Выключить (источник уничтожается, контекст остаётся — быстрый рестарт) */
	function stop() {
		stopSource();
		playing = false;
	}

	/** Сменить тип шума (на лету, если играет) */
	function setKind(next) {
		if (!['white', 'pink', 'brown'].includes(next)) return;
		if (next === kind) return;
		kind = next;
		if (filter) filter.frequency.value = kind === 'brown' ? 900 : 8000;
		if (playing) startSource();
	}

	function setVolume(v) {
		volume = Math.min(1, Math.max(0, Number(v) || 0));
		if (gain && ctx) gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.05);
	}

	return {
		play,
		stop,
		setKind,
		setVolume,
		/** Мягко завершить всё (при выключении модуля/уходе со страницы) */
		dispose() {
			stop();
			if (ctx) {
				try {
					ctx.close();
				} catch {
					/* no-op */
				}
				ctx = null;
			}
		},
		get isPlaying() {
			return playing;
		},
		get currentKind() {
			return kind;
		}
	};
}

/** Короткий звуковой сигнал-напоминание (2 ноты, мягкая атака) */
export function chime() {
	const AC = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
	if (!AC) return;
	const ctx = new AC();
	const notes = [880, 1174.66];
	notes.forEach((freq, i) => {
		const osc = ctx.createOscillator();
		const g = ctx.createGain();
		const t0 = ctx.currentTime + i * 0.16;
		osc.type = 'sine';
		osc.frequency.value = freq;
		g.gain.setValueAtTime(0, t0);
		g.gain.linearRampToValueAtTime(0.22, t0 + 0.03);
		g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45);
		osc.connect(g);
		g.connect(ctx.destination);
		osc.start(t0);
		osc.stop(t0 + 0.5);
	});
	setTimeout(() => ctx.close().catch(() => {}), 900);
}
