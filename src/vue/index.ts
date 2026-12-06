import { computed, onScopeDispose, ref, shallowRef, unref, watch, type ComputedRef, type Ref } from 'vue';
import {
  blockStore,
  clientStore,
  deathStore,
  entityStore,
  itemStore,
  type WebGUIStore,
} from '../store';
import {
  closeGui,
  hideVanilla,
  playSound,
  postToGame,
  registerHotkey,
  respawn,
  runCommand,
  sendChat,
  showToast,
  unregisterHotkey,
} from '../actions';
import { getToken, onHotkey, onWebGUIEvent } from '../utils';
import {
  remoteLoading,
  watchBalance,
  watchPermissions,
  watchQuests,
  watchRank,
  type WebGUIRemote,
} from '../integrations';
import type {
  WebGUIBalance,
  WebGUIQuestLog,
  WebGUIRank,
  PostToGamePayload,
  VanillaHudElement,
  WebGUIBlock,
  WebGUIClient,
  WebGUIDeath,
  WebGUIEntity,
  WebGUIHotkeyEvent,
  WebGUIHotkeyOptions,
  WebGUIItem,
  WebGUISoundOptions,
  WebGUIToast,
} from '../types';

/**
 * A plain value, a ref or a getter. Vue 3.3 ships the same type as `MaybeRefOrGetter`; it is
 * spelled out here so the entry point keeps working on older 3.x releases.
 */
type MaybeRefOrGetter<T> = T | Ref<T> | (() => T);

function resolve<T>(source: MaybeRefOrGetter<T>): T {
  return typeof source === 'function' ? (source as () => T)() : unref(source);
}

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
 * The entity the player right-clicked to open this GUI, or null when it was opened another
 * way.
 */
export function useWebGUIEntity(): Readonly<Ref<WebGUIEntity | null>> {
  return useStore(entityStore);
}

/**
 * The block this GUI was opened from, when the server bound a page to it, or null when it
 * was opened another way. Mod 2.9.0+.
 */
export function useWebGUIBlock(): Readonly<Ref<WebGUIBlock | null>> {
  return useStore(blockStore);
}

/**
 * The item this GUI was opened from, when the server bound a page to it, or null when it
 * was opened another way. Mod 2.9.0+.
 */
export function useWebGUIItem(): Readonly<Ref<WebGUIItem | null>> {
  return useStore(itemStore);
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

/**
 * Binds a key for as long as the surrounding effect scope lives (the component, in
 * `<script setup>`): calls `onPress` on each press and `options.onRelease` on each release,
 * while no game screen is open. `id` and `key` may be refs or getters; the key is registered
 * again when they change, and unregistered when the scope is disposed.
 *
 * Returns a ref that says whether the key is bound: false until the game confirms it, and
 * false when it refuses (see {@link registerHotkey}), outside the mod and with a mod
 * older than 2.9.0. Only the HUD page can register hotkeys.
 *
 * @example
 * const big = ref(false);
 * const bound = useHotkey('minimap', 'M', () => (big.value = !big.value), { description: 'Enlarge the map' });
 */
export function useHotkey(
  id: MaybeRefOrGetter<string>,
  key: MaybeRefOrGetter<string>,
  onPress: (event: WebGUIHotkeyEvent) => void,
  options: WebGUIHotkeyOptions = {},
): Readonly<Ref<boolean>> {
  const registered = ref(false);
  watch(
    // Two sources rather than one getter returning a pair: Vue compares each separately,
    // so a getter that re-runs with the same values does not register the key again.
    [() => resolve(id), () => resolve(key)],
    ([currentId, currentKey], _previous, onCleanup) => {
      let active = true;
      registered.value = false;
      const off = onHotkey(currentId, onPress, options.onRelease);
      registerHotkey({ id: currentId, key: currentKey, description: options.description }).then((ok) => {
        if (active) registered.value = ok;
      });
      onCleanup(() => {
        active = false;
        off();
        unregisterHotkey(currentId);
      });
    },
    { immediate: true },
  );
  return registered;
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

/** Runs a core `watch*` function for the lifetime of the surrounding effect scope. */
function useRemote<T>(start: (handler: (state: WebGUIRemote<T>) => void) => () => void): Readonly<Ref<WebGUIRemote<T>>> {
  const state = shallowRef<WebGUIRemote<T>>(remoteLoading());
  onScopeDispose(
    start((next) => {
      state.value = next;
    }),
  );
  return state;
}

/** The player's balance through Vault, kept up to date after purchases. */
export function useBalance(): Readonly<Ref<WebGUIRemote<WebGUIBalance>>> {
  return useRemote(watchBalance);
}

/** The player's quests, asked again each time one changes. */
export function useQuests(options: { completed?: boolean } = {}): Readonly<Ref<WebGUIRemote<WebGUIQuestLog>>> {
  return useRemote((handler) => watchQuests(handler, options));
}

/** The player's LuckPerms groups, prefix, suffix and meta, kept up to date. */
export function useRank(): Readonly<Ref<WebGUIRemote<WebGUIRank>>> {
  return useRemote(watchRank);
}

/** Whether the player has each permission, asked again when their permissions change. */
export function usePermissions(permissions: string[]): Readonly<Ref<WebGUIRemote<Record<string, boolean>>>> {
  return useRemote((handler) => watchPermissions(permissions, handler));
}

/**
 * Whether the player has a permission: null until the server answers, and while it cannot.
 * For showing and hiding things only; the server must still check on the action.
 */
export function usePermission(permission: string): ComputedRef<boolean | null> {
  const state = usePermissions([permission]);
  return computed(() => (state.value.data ? state.value.data[permission] === true : null));
}

export * from '../index';
