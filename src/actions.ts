import type { PostToGamePayload } from './types';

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
