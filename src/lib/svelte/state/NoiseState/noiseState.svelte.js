/**
 * NoiseState — состояние звукового модуля поверх Web Audio.
 *
 * Движок создаётся лениво и только в браузере: до первого касания «Включить» браузер
 * не даёт запустить AudioContext, а при пререндере window вообще нет.
 * Все операции идемпотентны — повторное включение не плодит источники.
 */

import { createNoiseEngine } from '$lib/js/Noise/index.js';
import { readJson, writeJson } from '$lib/js/Storage/index.js';

const NOISE_KEY = 'baby_tracker_noise_v1';

/** @type {ReturnType<typeof createNoiseEngine>|null} */
let engine = null;

export default function createNoiseState() {
	const saved = readJson(NOISE_KEY) || {};
	let kind = $state(['white', 'pink', 'brown'].includes(saved.kind) ? saved.kind : 'white');
	let volume = $state(typeof saved.volume === 'number' ? saved.volume : 0.6);
	let playing = $state(false);
	let supported = $state(true);

	function ensure() {
		if (engine) return engine;
		if (typeof window === 'undefined') return null;
		const AC = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
		if (!AC) {
			supported = false;
			return null;
		}
		engine = createNoiseEngine();
		engine.setKind(kind);
		engine.setVolume(volume);
		return engine;
	}

	function save() {
		writeJson(NOISE_KEY, { kind, volume });
	}

	function play() {
		const e = ensure();
		if (!e) return;
		e.setKind(kind);
		e.setVolume(volume);
		playing = e.play() === true;
	}

	function stop() {
		engine?.stop();
		playing = false;
	}

	function toggle() {
		if (playing) stop();
		else play();
		return playing;
	}

	/** @param {'white'|'pink'|'brown'} next */
	function setKind(next) {
		if (!['white', 'pink', 'brown'].includes(next)) return;
		kind = next;
		engine?.setKind(next);
		save();
	}

	/** @param {number} v 0..1 */
	function setVolume(v) {
		volume = Math.min(1, Math.max(0, Number(v) || 0));
		engine?.setVolume(volume);
		save();
	}

	return {
		get kind() {
			return kind;
		},
		get volume() {
			return volume;
		},
		get playing() {
			return playing;
		},
		get supported() {
			return supported;
		},
		play,
		stop,
		toggle,
		setKind,
		setVolume
	};
}
