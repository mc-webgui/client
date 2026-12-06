import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  blockStore,
  clientStore,
  deathStore,
  entityStore,
  itemStore,
  selectorStore,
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

/** Binds any core store to React. Every hook below is this plus a name. */
function useStore<T>(store: WebGUIStore<T>): T | null {
  return useSyncExternalStore(store.subscribe, store.get, store.getServerSnapshot);
}

/**
 * The player and their world, or null until the mod sends the first update.
 *
 * @example
 * const client = useWebGUIClient();
 * if (!client) return <Spinner />;
 * return <span>{client.username}</span>;
 */
export function useWebGUIClient(): WebGUIClient | null {
  return useStore(clientStore);
}

/**
 * The entity the player right-clicked to open this GUI, or null when it was opened another
 * way.
 */
export function useWebGUIEntity(): WebGUIEntity | null {
  return useStore(entityStore);
}

/**
 * The block this GUI was opened from, when the server bound a page to it, or null when it
 * was opened another way. Mod 2.9.0+.
 */
export function useWebGUIBlock(): WebGUIBlock | null {
  return useStore(blockStore);
}

/**
 * The item this GUI was opened from, when the server bound a page to it, or null when it
 * was opened another way. Mod 2.9.0+.
 */
export function useWebGUIItem(): WebGUIItem | null {
  return useStore(itemStore);
}

/**
 * The death that opened this page, or null until the mod describes it.
 *
 * Only ever set on a page the server configured as the death screen.
 */
export function useWebGUIDeath(): WebGUIDeath | null {
  return useStore(deathStore);
}

/**
 * One slice of the client state, re-rendering only when that slice changes.
 *
 * The mod pushes client updates constantly, so a component that only needs health should
 * not re-render every time the player walks.
 *
 * @example
 * const health = useWebGUISelector((c) => c.health);
 */
export function useWebGUISelector<T>(
  selector: (client: WebGUIClient) => T,
  equalFn: (a: T, b: T) => boolean = Object.is,
): T | null {
  // One store per mount: it holds the previously selected value, which two components
  // with different selectors must not share.
  const store = useMemo(() => selectorStore(selector, equalFn), [selector, equalFn]);
  return useStore(store);
}

/** A stable {@link postToGame}. */
export function usePostToGame(): (payload: PostToGamePayload) => void {
  return useCallback((payload: PostToGamePayload) => postToGame(payload), []);
}

/** A stable {@link closeGui}. */
export function useCloseGui(): () => void {
  return useCallback(() => closeGui(), []);
}

/** A stable {@link runCommand}. */
export function useRunCommand(): (command: string) => void {
  return useCallback((command: string) => runCommand(command), []);
}

/** A stable {@link respawn}, for the button on a custom death screen. */
export function useRespawn(): () => void {
  return useCallback(() => respawn(), []);
}

/** A stable {@link showToast}. */
export function useShowToast(): (toast: WebGUIToast) => void {
  return useCallback((toast: WebGUIToast) => showToast(toast), []);
}

/** A stable {@link playSound}. */
export function usePlaySound(): (id: string, options?: WebGUISoundOptions) => void {
  return useCallback((id: string, options?: WebGUISoundOptions) => playSound(id, options), []);
}

/**
 * Hides these vanilla HUD elements while the component is mounted, and shows them again when
 * it unmounts. See {@link hideVanilla}.
 *
 * @example
 * function Hotbar() {
 *   useHideVanilla(['hotbar']);
 *   ...
 * }
 */
export function useHideVanilla(elements: VanillaHudElement[]): void {
  const key = elements.join(',');
  useEffect(() => {
    hideVanilla(key ? (key.split(',') as VanillaHudElement[]) : []);
    return () => hideVanilla([]);
  }, [key]);
}

/**
 * Binds a key for as long as the component is mounted: calls `onPress` on each press and
 * `options.onRelease` on each release, while no game screen is open. Registers again when
 * `id`, `key` or `options.description` change, and unregisters on unmount. The handlers can
 * change freely without registering again.
 *
 * Returns whether the key is bound: false until the game confirms it, and false when it
 * refuses (see {@link registerHotkey}), outside the mod and with a mod older than
 * 2.9.0. Only the HUD page can register hotkeys.
 *
 * @example
 * function Minimap() {
 *   const [big, setBig] = useState(false);
 *   const bound = useHotkey('minimap', 'M', () => setBig((b) => !b), { description: 'Enlarge the map' });
 *   ...
 * }
 */
export function useHotkey(
  id: string,
  key: string,
  onPress: (event: WebGUIHotkeyEvent) => void,
  options: WebGUIHotkeyOptions = {},
): boolean {
  const [registered, setRegistered] = useState(false);
  const handlers = useRef({ onPress, onRelease: options.onRelease });
  useEffect(() => {
    handlers.current = { onPress, onRelease: options.onRelease };
  });
  const description = options.description;

  useEffect(() => {
    let active = true;
    setRegistered(false);
    const off = onHotkey(
      id,
      (e) => handlers.current.onPress(e),
      (e) => handlers.current.onRelease?.(e),
    );
    registerHotkey({ id, key, description }).then((ok) => {
      if (active) setRegistered(ok);
    });
    return () => {
      active = false;
      off();
      unregisterHotkey(id);
    };
  }, [id, key, description]);

  return registered;
}

/** A stable {@link sendChat}. */
export function useSendChat(): (message: string) => void {
  return useCallback((message: string) => sendChat(message), []);
}

/**
 * The signed token from the page URL.
 *
 * Goes through `useSyncExternalStore` with a no-op subscription so server rendering
 * returns null instead of tripping a hydration mismatch.
 */
export function useWebGUIToken(paramName = 'webgui_token'): string | null {
  const subscribe = useCallback(() => () => {}, []);
  const get = useCallback(() => getToken(paramName), [paramName]);
  return useSyncExternalStore(subscribe, get, () => null);
}

/** Subscribes to a server event for the lifetime of the component. */
export function useWebGUIEvent<T = unknown>(
  eventName: string,
  handler: (data: T) => void,
): void {
  useEffect(() => onWebGUIEvent<T>(eventName, handler), [eventName, handler]);
}

/** Runs a core `watch*` function for the lifetime of the component, keyed by `key`. */
function useRemote<T>(
  key: string,
  start: (handler: (state: WebGUIRemote<T>) => void) => () => void,
): WebGUIRemote<T> {
  const [state, setState] = useState<WebGUIRemote<T>>(remoteLoading);
  const begin = useRef(start);
  begin.current = start;
  useEffect(() => begin.current(setState), [key]);
  return state;
}

/**
 * The player's balance through Vault, kept up to date after purchases.
 *
 * @example
 * const { data } = useBalance();
 * return <span>{data?.formatted ?? '...'}</span>;
 */
export function useBalance(): WebGUIRemote<WebGUIBalance> {
  return useRemote('balance', watchBalance);
}

/**
 * The player's quests, asked again each time one changes.
 *
 * @example
 * const { data } = useQuests();
 * return <ul>{data?.quests.map((q) => <li key={q.id}>{q.name}</li>)}</ul>;
 */
export function useQuests(options: { completed?: boolean } = {}): WebGUIRemote<WebGUIQuestLog> {
  const completed = options.completed === true;
  return useRemote(`quests:${completed}`, (handler) => watchQuests(handler, { completed }));
}

/** The player's LuckPerms groups, prefix, suffix and meta, kept up to date. */
export function useRank(): WebGUIRemote<WebGUIRank> {
  return useRemote('rank', watchRank);
}

/** Whether the player has each permission, asked again when their permissions change. */
export function usePermissions(permissions: string[]): WebGUIRemote<Record<string, boolean>> {
  const key = permissions.join('\n');
  return useRemote(`permissions:${key}`, (handler) => watchPermissions(key ? key.split('\n') : [], handler));
}

/**
 * Whether the player has a permission: null until the server answers, and while it cannot.
 * For showing and hiding things only; the server must still check on the action.
 */
export function usePermission(permission: string): boolean | null {
  const { data } = usePermissions([permission]);
  return data ? data[permission] === true : null;
}

export * from '../index';
