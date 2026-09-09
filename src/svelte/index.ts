import { readable, type Readable } from 'svelte/store';
import {
  clientStore,
  deathStore,
  entityStore,
  selectorStore,
  type WebGUIStore,
} from '../store';
import type { WebGUIClient, WebGUIDeath, WebGUIEntity } from '../types';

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
 * The entity the player right-clicked to open this GUI, or null when it was opened by
 * command.
 */
export const webguiEntity: Readable<WebGUIEntity | null> = toReadable(entityStore);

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

/** Alias of {@link getToken}, named for Svelte's non-hook style. */
export { getToken as webguiToken } from '../utils';

export * from '../index';
