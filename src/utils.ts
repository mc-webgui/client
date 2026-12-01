import type { WebGUIChatMessage } from './types';

/** Whether this page is running inside the mod's browser rather than a normal tab. */
export function isInMod(): boolean {
  return typeof globalThis.window?.webgui !== 'undefined';
}

/** Whether the mod has sent the value yet. */
export function isReady(value: unknown): boolean {
  return value !== null && value !== undefined;
}

/**
 * The signed token the mod appended to this page's URL, or null when there is none
 * (tokens disabled on the server, or a normal browser tab).
 *
 * Static for the page's lifetime. Hand it to your backend to prove which player the
 * request belongs to.
 *
 * @param paramName the server's `queryParamName` setting
 */
export function getToken(paramName = 'webgui_token'): string | null {
  if (typeof globalThis.window === 'undefined') return null;
  return new URLSearchParams(globalThis.window.location.search).get(paramName) ?? null;
}

/**
 * Subscribes to a named event the server sends with `WebviewApi.emitToPage`.
 *
 * @param eventName the name as the server sends it, without the `webgui:` prefix
 * @returns an unsubscribe function
 */
export function onWebGUIEvent<T = unknown>(
  eventName: string,
  handler: (data: T) => void,
): () => void {
  if (typeof globalThis.window === 'undefined') return () => {};
  const listener = (e: Event) => handler((e as CustomEvent<T>).detail);
  const name = `webgui:${eventName}`;
  globalThis.window.addEventListener(name, listener as EventListener);
  return () => globalThis.window.removeEventListener(name, listener as EventListener);
}

/**
 * The URL of one of the game's own resources, as the player's resource packs have it, or
 * null outside the mod (or with a mod older than 2.1.0).
 *
 * @param id `namespace:path` or `namespace/path`
 *
 * @example
 * img.src = gameAsset('minecraft:textures/item/diamond.png') ?? fallback;
 */
export function gameAsset(id: string): string | null {
  const base = typeof globalThis.window === 'undefined' ? undefined : globalThis.window.webgui?.gameAssets;
  if (!base) return null;
  const colon = id.indexOf(':');
  const path =
    colon > 0 && !id.slice(0, colon).includes('/') ? id.slice(0, colon) + '/' + id.slice(colon + 1) : id;
  return base + path.replace(/^\/+/, '');
}

/**
 * Subscribes to the chat: every message the player receives while the page is open. Only
 * delivered to pages from an origin the server trusts. Mod 2.1.0 and newer.
 *
 * @returns an unsubscribe function
 */
export function onChat(handler: (message: WebGUIChatMessage) => void): () => void {
  return onWebGUIEvent('chat', handler);
}
