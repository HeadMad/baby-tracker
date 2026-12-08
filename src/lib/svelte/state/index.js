/* Точка входа слоя state: реактивные модули на рунах Svelte 5 */
import createTrackerState from './TrackerState/trackerState.svelte.js';
import createClockState from './ClockState/clockState.svelte.js';
import createToastState from './ToastState/toastState.svelte.js';
import createNoiseState from './NoiseState/noiseState.svelte.js';
import createUiState from './UiState/uiState.svelte.js';

/* Синглтоны: одно состояние на приложение */
export const trackerState = createTrackerState();
export const clockState = createClockState();
export const toastState = createToastState();
export const noiseState = createNoiseState();
export const uiState = createUiState();
