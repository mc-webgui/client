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
