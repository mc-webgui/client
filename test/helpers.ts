import { vi } from 'vitest';
import type {
  WebGUIClient,
  WebGUIDeath,
  WebGUIEntity,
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
