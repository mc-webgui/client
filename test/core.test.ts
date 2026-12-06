import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  installHotkeys,
  installWebgui,
  makeBlock,
  makeClient,
  makeDeath,
  makeEntity,
  makeItem,
  emitBlock,
  emitClient,
  emitDeath,
  emitEntity,
  emitHotkey,
  emitItem,
} from './helpers';

beforeEach(() => {
  vi.resetModules();
});

describe('stores', () => {
  it('start null and follow their event', async () => {
    const { clientStore, entityStore, deathStore } = await import('../src/store');
    expect(clientStore.get()).toBeNull();
    expect(entityStore.get()).toBeNull();
    expect(deathStore.get()).toBeNull();

    const client = makeClient({ username: 'Alex' });
    emitClient(client);
    expect(clientStore.get()).toEqual(client);

    const entity = makeEntity();
    emitEntity(entity);
    expect(entityStore.get()).toEqual(entity);
    emitEntity(null);
    expect(entityStore.get()).toBeNull();

    const death = makeDeath();
    emitDeath(death);
    expect(deathStore.get()).toEqual(death);
  });

  it('seed from window.webgui for events that already fired', async () => {
    // The mod fires webgui:death once, right after the document loads. A bundle that
    // only subscribes later would miss it entirely without this snapshot.
    const death = makeDeath({ deathMessage: 'Steve fell from a high place' });
    installWebgui({ client: makeClient(), entity: makeEntity(), death });

    const { clientStore, entityStore, deathStore } = await import('../src/store');
    expect(clientStore.get()?.username).toBe('Steve');
    expect(entityStore.get()?.name).toBe('Librarian');
    expect(deathStore.get()).toEqual(death);
  });

  it('notify subscribers and stop after unsubscribe', async () => {
    const { clientStore } = await import('../src/store');
    const seen = vi.fn();
    const off = clientStore.subscribe(seen);

    emitClient(makeClient());
    expect(seen).toHaveBeenCalledTimes(1);

    off();
    emitClient(makeClient({ username: 'Bob' }));
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('report null for server rendering', async () => {
    const { clientStore } = await import('../src/store');
    emitClient(makeClient());
    expect(clientStore.getServerSnapshot()).toBeNull();
  });
});

describe('selectorStore', () => {
  it('returns the same reference while the selected value is equal', async () => {
    const { selectorStore } = await import('../src/store');
    const pos = selectorStore(
      (c) => ({ x: c.pos.x }),
      (a, b) => a.x === b.x,
    );

    emitClient(makeClient({ pos: { x: 1, y: 64, z: 0 } }));
    const first = pos.get();

    // Same x, different object: a naive selector would hand React a new reference every
    // read and spin useSyncExternalStore forever.
    emitClient(makeClient({ pos: { x: 1, y: 70, z: 5 } }));
    expect(pos.get()).toBe(first);

    emitClient(makeClient({ pos: { x: 2, y: 70, z: 5 } }));
    expect(pos.get()).not.toBe(first);
    expect(pos.get()).toEqual({ x: 2 });
  });

  it('is null while there is no client', async () => {
    const { selectorStore } = await import('../src/store');
    expect(selectorStore((c) => c.health).get()).toBeNull();
  });
});

describe('actions', () => {
  it('reach window.webgui', async () => {
    const ns = installWebgui();
    const { postToGame, closeGui, runCommand, respawn } = await import('../src/actions');

    postToGame({ channel: 'shop:buy', item: 'diamond' });
    expect(ns.postToGame).toHaveBeenCalledWith({ channel: 'shop:buy', item: 'diamond' });

    closeGui();
    expect(ns.closeGui).toHaveBeenCalled();

    runCommand('spawn');
    expect(ns.postToGame).toHaveBeenCalledWith({ channel: 'command', command: 'spawn' });

    respawn();
    expect(ns.respawn).toHaveBeenCalled();
  });

  it('are no-ops outside the mod', async () => {
    const { postToGame, closeGui, runCommand, respawn } = await import('../src/actions');
    expect(() => {
      postToGame('hi');
      closeGui();
      runCommand('spawn');
      respawn();
    }).not.toThrow();
  });

  it('tolerate a mod build with no respawn support', async () => {
    // respawn arrived in 1.7.1; a page may well be running against an older client.
    const ns = installWebgui();
    delete (ns as { respawn?: () => void }).respawn;
    const { respawn } = await import('../src/actions');
    expect(() => respawn()).not.toThrow();
  });
});

describe('utils', () => {
  it('isInMod reflects the namespace', async () => {
    const { isInMod } = await import('../src/utils');
    expect(isInMod()).toBe(false);
    installWebgui();
    expect(isInMod()).toBe(true);
  });

  it('getToken reads the query parameter', async () => {
    const { getToken } = await import('../src/utils');
    window.history.replaceState({}, '', '/?webgui_token=abc&other=1');
    expect(getToken()).toBe('abc');
    expect(getToken('other')).toBe('1');
    expect(getToken('missing')).toBeNull();
  });

  it('onWebGUIEvent subscribes and unsubscribes', async () => {
    const { onWebGUIEvent } = await import('../src/utils');
    const handler = vi.fn();
    const off = onWebGUIEvent<{ balance: number }>('wallet', handler);

    window.dispatchEvent(new CustomEvent('webgui:wallet', { detail: { balance: 7 } }));
    expect(handler).toHaveBeenCalledWith({ balance: 7 });

    off();
    window.dispatchEvent(new CustomEvent('webgui:wallet', { detail: { balance: 9 } }));
    expect(handler).toHaveBeenCalledTimes(1);
  });
});

describe('2.1.0 additions', () => {
  it('showToast and sendChat reach window.webgui', async () => {
    const ns = installWebgui();
    const showToast = vi.fn();
    const sendChat = vi.fn();
    Object.assign(ns, { showToast, sendChat });
    const actions = await import('../src/actions');

    actions.showToast({ title: 'Done', icon: 'minecraft:diamond' });
    expect(showToast).toHaveBeenCalledWith({ title: 'Done', icon: 'minecraft:diamond' });

    actions.sendChat('hi');
    expect(sendChat).toHaveBeenCalledWith('hi');
  });

  it('showToast and sendChat are no-ops on an older mod and outside it', async () => {
    const actions = await import('../src/actions');
    expect(() => {
      actions.showToast({ title: 'x' });
      actions.sendChat('x');
    }).not.toThrow();
    installWebgui();
    expect(() => actions.showToast({ title: 'x' })).not.toThrow();
  });

  it('playSound reaches window.webgui, and is a no-op without it', async () => {
    const actions = await import('../src/actions');
    expect(() => actions.playSound('minecraft:ui.button.click')).not.toThrow();
    const ns = installWebgui();
    expect(() => actions.playSound('minecraft:ui.button.click')).not.toThrow();

    const playSound = vi.fn();
    Object.assign(ns, { playSound });
    actions.playSound('minecraft:ui.button.click', { volume: 0.25 });
    expect(playSound).toHaveBeenCalledWith('minecraft:ui.button.click', { volume: 0.25 });
  });

  it('hideVanilla reaches window.webgui, and is a no-op without it', async () => {
    const actions = await import('../src/actions');
    expect(() => actions.hideVanilla(['hotbar'])).not.toThrow();
    const ns = installWebgui();
    const hideVanilla = vi.fn();
    Object.assign(ns, { hideVanilla });
    actions.hideVanilla(['hotbar', 'bossbar']);
    expect(hideVanilla).toHaveBeenCalledWith(['hotbar', 'bossbar']);
  });

  it('resolvePlaceholders passes through, and rejects without support', async () => {
    const { resolvePlaceholders } = await import('../src/actions');
    await expect(resolvePlaceholders(['player:name'])).rejects.toThrow(/2\.1\.0/);

    const ns = installWebgui();
    Object.assign(ns, { resolvePlaceholders: vi.fn(async () => ({ 'player:name': 'Steve' })) });
    await expect(resolvePlaceholders(['player:name'])).resolves.toEqual({ 'player:name': 'Steve' });
  });

  it('gameAsset builds the URL from either id form', async () => {
    const { gameAsset } = await import('../src/utils');
    expect(gameAsset('minecraft:textures/item/diamond.png')).toBeNull();

    const ns = installWebgui();
    Object.assign(ns, { gameAssets: 'http://127.0.0.1:25580/t/game/' });
    expect(gameAsset('minecraft:textures/item/diamond.png')).toBe(
      'http://127.0.0.1:25580/t/game/minecraft/textures/item/diamond.png',
    );
    expect(gameAsset('minecraft/textures/item/diamond.png')).toBe(
      'http://127.0.0.1:25580/t/game/minecraft/textures/item/diamond.png',
    );
  });

  it('onChat delivers webgui:chat', async () => {
    const { onChat } = await import('../src/utils');
    const handler = vi.fn();
    const off = onChat(handler);
    const message = { text: '<Steve> hi', json: null, type: 'chat' as const, sender: { uuid: 'u', name: 'Steve' } };
    window.dispatchEvent(new CustomEvent('webgui:chat', { detail: message }));
    expect(handler).toHaveBeenCalledWith(message);
    off();
  });
});

describe('loadGameFont', () => {
  it('resolves null outside the mod', async () => {
    const { loadGameFont } = await import('../src/utils');
    await expect(loadGameFont()).resolves.toBeNull();
  });

  it('links the stylesheet once and resolves with the family', async () => {
    const ns = installWebgui();
    Object.assign(ns, { gameFont: 'http://127.0.0.1:25580/t/font/minecraft.css' });
    const { loadGameFont } = await import('../src/utils');
    const pending = loadGameFont();
    const link = document.querySelector('link[data-webgui-font]') as HTMLLinkElement;
    expect(link.href).toBe('http://127.0.0.1:25580/t/font/minecraft.css');
    link.onload?.(new Event('load'));
    await expect(pending).resolves.toBe('Minecraft');
    await loadGameFont();
    expect(document.querySelectorAll('link[data-webgui-font]').length).toBe(1);
    link.remove();
  });
});

describe('worldScreen', () => {
  it('is null outside the mod and on the player\'s own screen', async () => {
    const { worldScreen } = await import('../src/utils');
    expect(worldScreen()).toBeNull();
    installWebgui();
    expect(worldScreen()).toBeNull();
  });

  it('returns the screen a page is on', async () => {
    const ns = installWebgui();
    Object.assign(ns, { screen: { id: 'lobby', width: 3.2, height: 1.8 } });
    const { worldScreen } = await import('../src/utils');
    expect(worldScreen()).toEqual({ id: 'lobby', width: 3.2, height: 1.8 });
  });
});

describe('block and item context', () => {
  it('start null and follow their events', async () => {
    const { blockStore, itemStore } = await import('../src/store');
    expect(blockStore.get()).toBeNull();
    expect(itemStore.get()).toBeNull();

    const block = makeBlock();
    emitBlock(block);
    expect(blockStore.get()).toEqual(block);
    emitBlock(null);
    expect(blockStore.get()).toBeNull();

    const item = makeItem({ count: 3 });
    emitItem(item);
    expect(itemStore.get()).toEqual(item);
    emitItem(null);
    expect(itemStore.get()).toBeNull();
  });

  it('seed from window.webgui', async () => {
    installWebgui({ entity: null, block: makeBlock(), item: null });
    const { blockStore, itemStore, entityStore } = await import('../src/store');
    expect(blockStore.get()?.id).toBe('minecraft:lectern');
    expect(blockStore.get()?.pos).toEqual({ x: 10, y: 64, z: -3 });
    expect(itemStore.get()).toBeNull();
    expect(entityStore.get()).toBeNull();
  });

  it('stay null on a mod that does not send them', async () => {
    installWebgui({ entity: makeEntity() });
    const { blockStore, itemStore } = await import('../src/store');
    expect(blockStore.get()).toBeNull();
    expect(itemStore.get()).toBeNull();
  });
});

describe('hotkeys', () => {
  it('registerHotkey resolves false outside the mod and on an older mod', async () => {
    const { registerHotkey, unregisterHotkey } = await import('../src/actions');
    await expect(registerHotkey({ id: 'map', key: 'M' })).resolves.toBe(false);
    expect(() => unregisterHotkey('map')).not.toThrow();

    installWebgui();
    await expect(registerHotkey({ id: 'map', key: 'M' })).resolves.toBe(false);
    expect(() => unregisterHotkey('map')).not.toThrow();
  });

  it('registerHotkey and unregisterHotkey reach window.webgui', async () => {
    const ns = installWebgui();
    const fns = installHotkeys(ns, (h) => h.key !== 'Escape');
    const { registerHotkey, unregisterHotkey } = await import('../src/actions');

    await expect(registerHotkey({ id: 'map', key: 'M', description: 'Open the map' })).resolves.toBe(true);
    expect(fns.registerHotkey).toHaveBeenCalledWith({ id: 'map', key: 'M', description: 'Open the map' });

    await expect(registerHotkey({ id: 'menu', key: 'Escape' })).resolves.toBe(false);
    expect(fns.registerHotkey).toHaveBeenLastCalledWith({ id: 'menu', key: 'Escape' });

    unregisterHotkey('map');
    expect(fns.unregisterHotkey).toHaveBeenCalledWith('map');
  });

  it('registerHotkey resolves false rather than rejecting or throwing', async () => {
    const ns = installWebgui();
    const { registerHotkey } = await import('../src/actions');

    Object.assign(ns, { registerHotkey: vi.fn(() => Promise.reject(new Error('gone'))) });
    await expect(registerHotkey({ id: 'map', key: 'M' })).resolves.toBe(false);

    Object.assign(ns, {
      registerHotkey: vi.fn(() => {
        throw new Error('broken');
      }),
    });
    await expect(registerHotkey({ id: 'map', key: 'M' })).resolves.toBe(false);
  });

  it('onHotkey hears only its own id, presses and releases', async () => {
    const { onHotkey } = await import('../src/utils');
    const press = vi.fn();
    const release = vi.fn();
    const off = onHotkey('map', press, release);

    emitHotkey('map');
    emitHotkey('other');
    expect(press).toHaveBeenCalledTimes(1);
    expect(press).toHaveBeenCalledWith({ id: 'map' });
    expect(release).not.toHaveBeenCalled();

    emitHotkey('map', true);
    emitHotkey('other', true);
    expect(release).toHaveBeenCalledTimes(1);
    expect(press).toHaveBeenCalledTimes(1);

    off();
    emitHotkey('map');
    emitHotkey('map', true);
    expect(press).toHaveBeenCalledTimes(1);
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('onHotkey works without a release handler', async () => {
    const { onHotkey } = await import('../src/utils');
    const press = vi.fn();
    const off = onHotkey('map', press);
    expect(() => emitHotkey('map', true)).not.toThrow();
    emitHotkey('map');
    expect(press).toHaveBeenCalledTimes(1);
    off();
  });
});
