import createAuthState from './authState.svelte.js';

/** Единственный экземпляр на приложение */
export const authState = createAuthState();

export default authState;
