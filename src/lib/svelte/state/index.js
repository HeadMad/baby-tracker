/* Точка входа слоя state: реактивные модули на рунах Svelte 5 */
import createTrackerState from './TrackerState/trackerState.svelte.js';
import clockState from './ClockState/index.js';
import createToastState from './ToastState/toastState.svelte.js';
import createNoiseState from './NoiseState/noiseState.svelte.js';
import createUiState from './UiState/uiState.svelte.js';
import createUpdateState from './UpdateState/updateState.svelte.js';
import createNotifyState from './NotifyState/notifyState.svelte.js';
import createAuthState from './AuthState/authState.svelte.js';
import createShareSyncState from './ShareSyncState/shareSync.svelte.js';

/* Синглтоны: одно состояние на приложение.
   Часы берём из ClockState/index.js, а не создаём здесь второй экземпляр:
   UiTimer читает именно тот модуль, поэтому интервал должен заводиться
   на нём же — иначе таймеры стоят на месте. */
export const trackerState = createTrackerState();
export { clockState };
export const toastState = createToastState();
export const noiseState = createNoiseState();
export const uiState = createUiState();
export const updateState = createUpdateState();
export const notifyState = createNotifyState();
export const authState = createAuthState();
/* Фоновая отправка обновлений ребёнка: зависит от уже созданных trackerState и authState */
export const shareSyncState = createShareSyncState(trackerState, authState);
