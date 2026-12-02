import { computed, onScopeDispose, shallowRef, type ComputedRef, type Ref } from 'vue';
import {
  clientStore,
  deathStore,
  entityStore,
  type WebGUIStore,
} from '../store';
import { closeGui, hideVanilla, playSound, postToGame, respawn, runCommand, sendChat, showToast } from '../actions';
import { getToken, onWebGUIEvent } from '../utils';
import type { PostToGamePayload, VanillaHudElement, WebGUIClient, WebGUIDeath, WebGUIEntity, WebGUISoundOptions, WebGUIToast } from '../types';

/** Binds any core store to Vue's reactivity. Every composable below is this plus a name. */
function useStore<T>(store: WebGUIStore<T>): Readonly<Ref<T | null>> {
  const state = shallowRef<T | null>(store.get());
  const unsubscribe = store.subscribe(() => {
    state.value = store.get();
  });
  onScopeDispose(unsubscribe);
  return state;
}

/** The player and their world, or null until the mod sends the first update. */
export function useWebGUIClient(): Readonly<Ref<WebGUIClient | null>> {
  return useStore(clientStore);
}

/**
 * The entity the player right-clicked to open this GUI, or null when it was opened by
 * command.
 */
export function useWebGUIEntity(): Readonly<Ref<WebGUIEntity | null>> {
  return useStore(entityStore);
}

/**
 * The death that opened this page, or null until the mod describes it.
 *
 * Only ever set on a page the server configured as the death screen.
 */
export function useWebGUIDeath(): Readonly<Ref<WebGUIDeath | null>> {
  return useStore(deathStore);
}

/**
 * One slice of the client state.
 *
 * Vue's own dependency tracking already stops a template from re-rendering when the
 * selected value is unchanged, so this is a plain computed over the client ref —
 * `equalFn` is honoured for values Object.is would call distinct, such as fresh objects.
 */
export function useWebGUISelector<T>(
  selector: (client: WebGUIClient) => T,
  equalFn: (a: T, b: T) => boolean = Object.is,
): ComputedRef<T | null> {
  const client = useWebGUIClient();
  let last: T | null = null;
  return computed(() => {
    const c = client.value;
    if (c === null) return null;
    const next = selector(c);
    if (last !== null && equalFn(last, next)) return last;
    last = next;
    return next;
  });
}

/** {@link postToGame}, as a composable for symmetry with the rest. */
export function usePostToGame(): (payload: PostToGamePayload) => void {
  return postToGame;
}

/** {@link closeGui}, as a composable. */
export function useCloseGui(): () => void {
  return closeGui;
}

/** {@link runCommand}, as a composable. */
export function useRunCommand(): (command: string) => void {
  return runCommand;
}

/** {@link respawn}, for the button on a custom death screen. */
export function useRespawn(): () => void {
  return respawn;
}

/** {@link showToast}, for symmetry with the React entry point. */
export function useShowToast(): (toast: WebGUIToast) => void {
  return showToast;
}

/** {@link playSound}, for symmetry with the React entry point. */
export function usePlaySound(): (id: string, options?: WebGUISoundOptions) => void {
  return playSound;
}

/**
 * Hides these vanilla HUD elements for as long as the calling component lives, and shows them
 * again when it is unmounted. See {@link hideVanilla}.
 */
export function useHideVanilla(elements: VanillaHudElement[]): void {
  hideVanilla(elements);
  onScopeDispose(() => hideVanilla([]));
}

/** {@link sendChat}, for symmetry with the React entry point. */
export function useSendChat(): (message: string) => void {
  return sendChat;
}

/** The signed token from the page URL. Static for the page's lifetime. */
export function useWebGUIToken(paramName = 'webgui_token'): string | null {
  return getToken(paramName);
}

/** Subscribes to a server event for the lifetime of the surrounding effect scope. */
export function useWebGUIEvent<T = unknown>(
  eventName: string,
  handler: (data: T) => void,
): void {
  onScopeDispose(onWebGUIEvent<T>(eventName, handler));
}

export * from '../index';
