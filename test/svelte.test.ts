import { describe, it, expect, vi, beforeEach } from 'vitest';
import { get } from 'svelte/store';
import {
  installHotkeys,
  installWebgui,
  makeBlock,
  makeClient,
  makeDeath,
  makeItem,
  emitBlock,
  emitClient,
  emitDeath,
  emitHotkey,
  emitItem,
  installServer,
} from './helpers';

/** Lets the promise registerHotkey returned settle. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  vi.resetModules();
});

describe('svelte bindings', () => {
  it('webguiClient is a readable that follows the event', async () => {
    const { webguiClient } = await import('../src/svelte/index');
    const seen: Array<string | undefined> = [];
    const off = webguiClient.subscribe((c) => seen.push(c?.username));

    // Svelte's contract: the subscriber is called immediately with the current value.
    expect(seen).toEqual([undefined]);

    emitClient(makeClient({ username: 'Alex' }));
    expect(seen).toEqual([undefined, 'Alex']);

    off();
    emitClient(makeClient({ username: 'Bob' }));
    expect(seen).toEqual([undefined, 'Alex']);
  });

  it('webguiDeath seeds from the snapshot', async () => {
    installWebgui({ death: makeDeath() });
    const { webguiDeath } = await import('../src/svelte/index');
    expect(get(webguiDeath)?.deathMessage).toBe('Steve was slain by Zombie');
  });

  it('webguiDeath follows a later event', async () => {
    const { webguiDeath } = await import('../src/svelte/index');
    const off = webguiDeath.subscribe(() => {});
    emitDeath(makeDeath({ cause: 'lava' }));
    expect(get(webguiDeath)?.cause).toBe('lava');
    off();
  });

  it('webguiSelector narrows to one field', async () => {
    const { webguiSelector } = await import('../src/svelte/index');
    const health = webguiSelector((c) => c.health);
    const seen: Array<number | null> = [];
    const off = health.subscribe((v) => seen.push(v));

    emitClient(makeClient({ health: 4 }));
    expect(seen).toEqual([null, 4]);
    off();
  });

  it('webguiBlock and webguiItem seed from the snapshot and follow their events', async () => {
    installWebgui({ block: makeBlock(), item: null });
    const { webguiBlock, webguiItem } = await import('../src/svelte/index');
    expect(get(webguiBlock)?.dimension).toBe('minecraft:overworld');
    expect(get(webguiItem)).toBeNull();

    const offBlock = webguiBlock.subscribe(() => {});
    const offItem = webguiItem.subscribe(() => {});
    emitBlock(null);
    emitItem(makeItem({ count: 16 }));
    expect(get(webguiBlock)).toBeNull();
    expect(get(webguiItem)?.count).toBe(16);
    offBlock();
    offItem();
  });

  it('webguiHotkey registers while subscribed and unregisters with the last subscriber', async () => {
    const ns = installWebgui();
    const fns = installHotkeys(ns);
    const { webguiHotkey } = await import('../src/svelte/index');
    const press = vi.fn();
    const release = vi.fn();

    const hotkey = webguiHotkey('map', 'M', press, { description: 'Open the map', onRelease: release });
    expect(fns.registerHotkey).not.toHaveBeenCalled();

    const seen: boolean[] = [];
    const off = hotkey.subscribe((v) => seen.push(v));
    expect(fns.registerHotkey).toHaveBeenCalledWith({ id: 'map', key: 'M', description: 'Open the map' });
    await settle();
    expect(seen).toEqual([false, true]);

    emitHotkey('map');
    emitHotkey('map', true);
    emitHotkey('other');
    expect(press).toHaveBeenCalledTimes(1);
    expect(release).toHaveBeenCalledTimes(1);

    off();
    expect(fns.unregisterHotkey).toHaveBeenCalledWith('map');
    emitHotkey('map');
    expect(press).toHaveBeenCalledTimes(1);

    // Subscribing again registers again, starting from false rather than the stale true.
    const again: boolean[] = [];
    const off2 = hotkey.subscribe((v) => again.push(v));
    expect(again).toEqual([false]);
    expect(fns.registerHotkey).toHaveBeenCalledTimes(2);
    off2();
  });

  it('webguiHotkey reports false when the game refuses the key', async () => {
    const ns = installWebgui();
    installHotkeys(ns, false);
    const { webguiHotkey } = await import('../src/svelte/index');
    const hotkey = webguiHotkey('debug', 'F3', () => {});
    const off = hotkey.subscribe(() => {});
    await settle();
    expect(get(hotkey)).toBe(false);
    off();
  });

  it('webguiHotkey is a harmless no-op outside the mod and on an older mod', async () => {
    const { webguiHotkey } = await import('../src/svelte/index');
    const outside = webguiHotkey('map', 'M', () => {});
    const off = outside.subscribe(() => {});
    await settle();
    expect(get(outside)).toBe(false);
    expect(() => off()).not.toThrow();

    installWebgui();
    const older = webguiHotkey('map', 'M', () => {});
    const off2 = older.subscribe(() => {});
    await settle();
    expect(get(older)).toBe(false);
    expect(() => off2()).not.toThrow();
  });

  it('re-exports the core surface', async () => {
    const mod = await import('../src/svelte/index');
    expect(typeof mod.webguiToken).toBe('function');
    expect(typeof mod.runCommand).toBe('function');
  });

  it('webguiRank follows the rank while subscribed', async () => {
    installServer(() => ({ ok: true, primaryGroup: 'vip', groups: [], prefix: null, suffix: null, meta: {} }));
    const { webguiRank } = await import('../src/svelte/index');
    const seen: Array<string | undefined> = [];
    const off = webguiRank.subscribe((s) => seen.push(s.data?.primaryGroup));
    expect(seen).toEqual([undefined]);
    await vi.waitFor(() => expect(seen).toEqual([undefined, 'vip']));
    off();
  });
});
