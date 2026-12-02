import type { PostToGamePayload, VanillaHudElement, WebGUISoundOptions, WebGUIToast } from './types';

/**
 * Sends a message to the server, where it arrives as a page event.
 *
 * A no-op outside the mod, so the same page can run in a normal browser tab without
 * guards at every call site.
 */
export function postToGame(payload: PostToGamePayload): void {
  if (typeof globalThis.window === 'undefined') return;
  globalThis.window.webgui?.postToGame(payload);
}

/** Closes the GUI or HUD the server opened. */
export function closeGui(): void {
  if (typeof globalThis.window === 'undefined') return;
  globalThis.window.webgui?.closeGui();
}

/**
 * Runs a Minecraft command as the player, exactly as if they had typed it in chat.
 *
 * Only works when the page is served from an origin the server declared trusted
 * (`trustedCommandOrigins` in the mod's server config). From any other origin the mod
 * silently drops the request. Fire-and-forget: feedback appears in the game, not here.
 *
 * @param command the command, with or without a leading slash
 *
 * @example
 * runCommand('give @s minecraft:diamond 1');
 */
export function runCommand(command: string): void {
  postToGame({ channel: 'command', command });
}

/**
 * Respawns the player.
 *
 * Stands in for the vanilla Respawn button, and is the only way off a page that replaced
 * the death screen. Ignored by the mod when the player is not actually dead.
 */
export function respawn(): void {
  if (typeof globalThis.window === 'undefined') return;
  globalThis.window.webgui?.respawn?.();
}

/**
 * Shows a toast in the corner of the screen, drawn like an advancement. It belongs to the
 * game, so it stays up after the page closes. Five every ten seconds at most; the rest are
 * dropped. Mod 2.1.0 and newer; a no-op before that and outside the mod.
 *
 * @example
 * showToast({ title: 'Purchase complete', description: 'Diamond sword', icon: 'minecraft:diamond_sword' });
 */
export function showToast(toast: WebGUIToast): void {
  if (typeof globalThis.window === 'undefined') return;
  globalThis.window.webgui?.showToast?.(toast);
}

/**
 * Plays one of the game's sounds, such as `minecraft:ui.button.click`, under the player's
 * own volume settings. Any sound the game knows works, including those a server resource
 * pack adds; an unknown id is ignored. Twenty a second at most; the rest are dropped.
 * Mod 2.6.0 and newer; a no-op before that and outside the mod.
 *
 * @param id the sound event id
 * @param options volume 0–1 and pitch 0.5–2, both 1 by default
 *
 * @example
 * button.onclick = () => playSound('minecraft:ui.button.click', { volume: 0.25 });
 */
export function playSound(id: string, options?: WebGUISoundOptions): void {
  if (typeof globalThis.window === 'undefined') return;
  globalThis.window.webgui?.playSound?.(id, options);
}

/**
 * Hides the vanilla HUD elements this page draws itself, such as the hotbar or the boss bar.
 * Each call replaces the last; `hideVanilla([])` shows everything again.
 *
 * They stay hidden only while this page is on screen: a HUD page's while the HUD is shown, a
 * GUI's while it is open. When the page closes, navigates or reloads they come back on their
 * own. On Minecraft 1.20.1 the title and the action bar cannot be hidden. Mod 2.6.0 and
 * newer; a no-op before that and outside the mod.
 *
 * @example
 * hideVanilla(['hotbar', 'health', 'effects']);
 */
export function hideVanilla(elements: VanillaHudElement[]): void {
  if (typeof globalThis.window === 'undefined') return;
  globalThis.window.webgui?.hideVanilla?.(elements);
}

/**
 * Says something in chat as the player, signed like a typed message.
 *
 * Only from an origin the server trusts (`trustedCommandOrigins`), never a command (a
 * leading `/` is refused; use {@link runCommand}), and five every ten seconds at most.
 * Mod 2.1.0 and newer.
 */
export function sendChat(message: string): void {
  if (typeof globalThis.window === 'undefined') return;
  globalThis.window.webgui?.sendChat?.(message);
}

/**
 * Asks the server for the values of Text Placeholder API placeholders, such as
 * `player:playtime`. The server answers only for the ids it lists in `pagePlaceholders`;
 * any other comes back null. Rejects when the server does not have Text Placeholder API,
 * outside the mod, or with a mod older than 2.1.0.
 */
export function resolvePlaceholders(keys: string[]): Promise<Record<string, string | null>> {
  const resolve =
    typeof globalThis.window === 'undefined' ? undefined : globalThis.window.webgui?.resolvePlaceholders;
  if (!resolve) return Promise.reject(new Error('resolvePlaceholders needs WebGUI 2.1.0 or newer'));
  return resolve(keys);
}
