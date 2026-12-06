import { vi } from 'vitest';
import type {
  WebGUIBlock,
  WebGUIClient,
  WebGUIDeath,
  WebGUIEntity,
  WebGUIHotkey,
  WebGUIItem,
  WebGUINamespace,
  PostToGamePayload,
} from '../src/types';

export function makeClient(overrides: Partial<WebGUIClient> = {}): WebGUIClient {
  return {
    playerUuid: '00000000-0000-0000-0000-000000000001',
    username: 'Steve',
    webviewMode: 'GUI_SCREEN',
    dimension: 'minecraft:overworld',
    pos: { x: 0, y: 64, z: 0 },
    look: { yaw: 0, pitch: 0 },
    fov: 70,
    lookingAt: { type: 'none' },
    health: 20,
    maxHealth: 20,
    food: 20,
    xpLevel: 0,
    gamemode: 'survival',
    ...overrides,
  };
}

export function makeEntity(overrides: Partial<WebGUIEntity> = {}): WebGUIEntity {
  return {
    uuid: '00000000-0000-0000-0000-0000000000ff',
    type: 'minecraft:villager',
    name: 'Librarian',
    pos: { x: 1, y: 65, z: 2 },
    ...overrides,
  };
}

export function makeBlock(overrides: Partial<WebGUIBlock> = {}): WebGUIBlock {
  return {
    id: 'minecraft:lectern',
    pos: { x: 10, y: 64, z: -3 },
    dimension: 'minecraft:overworld',
    ...overrides,
  };
}

export function makeItem(overrides: Partial<WebGUIItem> = {}): WebGUIItem {
  return {
    id: 'minecraft:compass',
    name: 'Server Menu',
    count: 1,
    ...overrides,
  };
}

export function makeDeath(overrides: Partial<WebGUIDeath> = {}): WebGUIDeath {
  return {
    killer: {
      type: 'mob',
      name: 'Zombie',
      uuid: '00000000-0000-0000-0000-0000000000aa',
      entityType: 'minecraft:zombie',
    },
    cause: 'mob',
    deathMessage: 'Steve was slain by Zombie',
    hardcore: false,
    canRespawn: true,
    ...overrides,
  };
}

type Spy = ReturnType<typeof vi.fn>;

/** Installs a fake `window.webgui` with spy-backed methods and returns it. */
export function installWebgui(
  overrides: Partial<WebGUINamespace> = {},
): WebGUINamespace & { postToGame: Spy; closeGui: Spy; respawn: Spy } {
  const ns = {
    postToGame: vi.fn((_payload: PostToGamePayload) => {}),
    closeGui: vi.fn(() => {}),
    respawn: vi.fn(() => {}),
    on: vi.fn(),
    off: vi.fn(),
    ...overrides,
  } as WebGUINamespace & { postToGame: Spy; closeGui: Spy; respawn: Spy };
  (window as unknown as { webgui: WebGUINamespace }).webgui = ns;
  return ns;
}

export function emitClient(client: WebGUIClient | null): void {
  window.dispatchEvent(new CustomEvent('webgui:client', { detail: client }));
}

export function emitEntity(entity: WebGUIEntity | null): void {
  window.dispatchEvent(new CustomEvent('webgui:entity', { detail: entity }));
}

export function emitDeath(death: WebGUIDeath): void {
  window.dispatchEvent(new CustomEvent('webgui:death', { detail: death }));
}

export function emitBlock(block: WebGUIBlock | null): void {
  window.dispatchEvent(new CustomEvent('webgui:block', { detail: block }));
}

export function emitItem(item: WebGUIItem | null): void {
  window.dispatchEvent(new CustomEvent('webgui:item', { detail: item }));
}

/** Fires what the mod fires when a registered key goes down, or up with `up`. */
export function emitHotkey(id: string, up = false): void {
  window.dispatchEvent(new CustomEvent(up ? 'webgui:hotkeyup' : 'webgui:hotkey', { detail: { id } }));
}

/**
 * Gives the installed `window.webgui` the 2.9.0 hotkey functions. `registerHotkey` resolves
 * with `answer` for every key, or with what `answer` returns for it.
 */
export function installHotkeys(
  ns: WebGUINamespace,
  answer: boolean | ((hotkey: WebGUIHotkey) => boolean) = true,
): { registerHotkey: Spy; unregisterHotkey: Spy } {
  const fns = {
    registerHotkey: vi.fn(async (hotkey: WebGUIHotkey) => (typeof answer === 'function' ? answer(hotkey) : answer)),
    unregisterHotkey: vi.fn((_id: string) => {}),
  };
  Object.assign(ns, fns);
  return fns;
}

/** Fires what the mod fires when the server's plugin sends something on a channel. */
export function serverReply(channel: string, data: Record<string, unknown>): void {
  window.dispatchEvent(new CustomEvent(`webgui:${channel}`, { detail: data }));
}

/**
 * Installs a fake `window.webgui` whose server answers each request (with its id) with what
 * `answer` returns for it, or not at all for undefined.
 */
export function installServer(
  answer: (request: Record<string, unknown>) => Record<string, unknown> | undefined,
): ReturnType<typeof installWebgui> {
  const ns = installWebgui();
  ns.postToGame.mockImplementation((payload: PostToGamePayload) => {
    const request = payload as unknown as Record<string, unknown>;
    const out = answer(request);
    if (out) queueMicrotask(() => serverReply(String(request.channel), { ...out, id: request.id }));
  });
  return ns;
}
