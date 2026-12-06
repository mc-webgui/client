import { readable, type Readable } from 'svelte/store';
import {
  blockStore,
  clientStore,
  deathStore,
  entityStore,
  itemStore,
  selectorStore,
  type WebGUIStore,
} from '../store';
import { registerHotkey, unregisterHotkey } from '../actions';
import { onHotkey } from '../utils';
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
  WebGUIBlock,
  WebGUIClient,
  WebGUIDeath,
  WebGUIEntity,
  WebGUIHotkeyEvent,
  WebGUIHotkeyOptions,
  WebGUIItem,
} from '../types';

/**
 * Adapts a core store to Svelte's readable contract.
 *
 * The two differ in one detail: Svelte hands the listener the value and expects it
 * immediately on subscribe, while the core listener takes no arguments and is only
 * called on change.
 */
function toReadable<T>(store: WebGUIStore<T>): Readable<T | null> {
  return readable<T | null>(store.get(), (set) => store.subscribe(() => set(store.get())));
}

/** The player and their world, or null until the mod sends the first update. */
export const webguiClient: Readable<WebGUIClient | null> = toReadable(clientStore);

/**
 * The entity the player right-clicked to open this GUI, or null when it was opened another
 * way.
 */
export const webguiEntity: Readable<WebGUIEntity | null> = toReadable(entityStore);

/**
 * The block this GUI was opened from, when the server bound a page to it, or null when it
 * was opened another way. Mod 2.9.0+.
 */
export const webguiBlock: Readable<WebGUIBlock | null> = toReadable(blockStore);

/**
 * The item this GUI was opened from, when the server bound a page to it, or null when it
 * was opened another way. Mod 2.9.0+.
 */
export const webguiItem: Readable<WebGUIItem | null> = toReadable(itemStore);

/**
 * The death that opened this page, or null until the mod describes it.
 *
 * Only ever set on a page the server configured as the death screen.
 */
export const webguiDeath: Readable<WebGUIDeath | null> = toReadable(deathStore);

/**
 * One slice of the client state, notifying only when that slice changes.
 *
 * The mod pushes client updates constantly, so a component that only needs health should
 * not re-run every time the player walks.
 */
export function webguiSelector<T>(
  selector: (client: WebGUIClient) => T,
  equalFn: (a: T, b: T) => boolean = Object.is,
): Readable<T | null> {
  return toReadable(selectorStore(selector, equalFn));
}

/**
 * A key bound while the returned store has subscribers: calls `onPress` on each press and
 * `options.onRelease` on each release, while no game screen is open. The first subscriber
 * registers the key and the last one to leave unregisters it, so `$name` in a component
 * binds it for the component's lifetime. Build the store in a reactive statement and it is
 * registered again whenever `id` or `key` change.
 *
 * The value says whether the key is bound: false until the game confirms it, and false
 * when it refuses (see {@link registerHotkey}), outside the mod and with a mod older
 * than 2.9.0. Only the HUD page can register hotkeys.
 *
 * @example
 * <script>
 *   import { webguiHotkey } from '@webgui/client/svelte';
 *   let big = false;
 *   $: minimapKey = webguiHotkey('minimap', 'M', () => (big = !big), { description: 'Enlarge the map' });
 * </script>
 * {#if $minimapKey}<p>Press M to enlarge the map</p>{/if}
 */
export function webguiHotkey(
  id: string,
  key: string,
  onPress: (event: WebGUIHotkeyEvent) => void,
  options: WebGUIHotkeyOptions = {},
): Readable<boolean> {
  return readable(false, (set) => {
    let active = true;
    set(false);
    const off = onHotkey(id, onPress, options.onRelease);
    registerHotkey({ id, key, description: options.description }).then((ok) => {
      if (active) set(ok);
    });
    return () => {
      active = false;
      off();
      unregisterHotkey(id);
    };
  });
}

/** A core `watch*` function as a store: it follows the value while the store has subscribers. */
function remote<T>(start: (handler: (state: WebGUIRemote<T>) => void) => () => void): Readable<WebGUIRemote<T>> {
  return readable<WebGUIRemote<T>>(remoteLoading(), (set) => start(set));
}

/**
 * The player's balance through Vault, kept up to date after purchases.
 *
 * @example
 * <script>
 *   import { webguiBalance } from '@webgui/client/svelte';
 * </script>
 * <span>{$webguiBalance.data?.formatted ?? '...'}</span>
 */
export const webguiBalance: Readable<WebGUIRemote<WebGUIBalance>> = remote(watchBalance);

/** The player's LuckPerms groups, prefix, suffix and meta, kept up to date. */
export const webguiRank: Readable<WebGUIRemote<WebGUIRank>> = remote(watchRank);

/** The player's quests, asked again each time one changes. */
export function webguiQuests(options: { completed?: boolean } = {}): Readable<WebGUIRemote<WebGUIQuestLog>> {
  return remote((handler) => watchQuests(handler, options));
}

/** Whether the player has each permission, asked again when their permissions change. */
export function webguiPermissions(permissions: string[]): Readable<WebGUIRemote<Record<string, boolean>>> {
  return remote((handler) => watchPermissions(permissions, handler));
}

/** Alias of {@link getToken}, named for Svelte's non-hook style. */
export { getToken as webguiToken } from '../utils';

export * from '../index';
