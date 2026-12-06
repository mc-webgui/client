import { describe, it, expect, vi, beforeEach } from 'vitest';
import { effectScope, nextTick, ref } from 'vue';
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
  serverReply,
} from './helpers';

/** Lets the promise registerHotkey returned settle. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  vi.resetModules();
});

/** Composables need an active effect scope; onScopeDispose warns without one. */
function inScope<T>(body: () => T): { value: T; stop: () => void } {
  const scope = effectScope();
  const value = scope.run(body) as T;
  return { value, stop: () => scope.stop() };
}

describe('vue bindings', () => {
  it('useWebGUIClient exposes a ref that follows the event', async () => {
    const { useWebGUIClient } = await import('../src/vue/index');
    const { value: client, stop } = inScope(() => useWebGUIClient());
    expect(client.value).toBeNull();

    emitClient(makeClient({ username: 'Alex' }));
    expect(client.value?.username).toBe('Alex');
    stop();
  });

  it('stops updating once the scope is disposed', async () => {
    const { useWebGUIClient } = await import('../src/vue/index');
    const { value: client, stop } = inScope(() => useWebGUIClient());
    emitClient(makeClient({ username: 'Alex' }));
    stop();

    emitClient(makeClient({ username: 'Bob' }));
    expect(client.value?.username).toBe('Alex');
  });

  it('useWebGUIDeath seeds from the snapshot', async () => {
    installWebgui({ death: makeDeath() });
    const { useWebGUIDeath } = await import('../src/vue/index');
    const { value: death, stop } = inScope(() => useWebGUIDeath());
    expect(death.value?.killer.name).toBe('Zombie');
    stop();
  });

  it('useWebGUIDeath follows a later event', async () => {
    const { useWebGUIDeath } = await import('../src/vue/index');
    const { value: death, stop } = inScope(() => useWebGUIDeath());
    emitDeath(makeDeath({ cause: 'fall' }));
    expect(death.value?.cause).toBe('fall');
    stop();
  });

  it('useWebGUISelector narrows to one field', async () => {
    const { useWebGUISelector } = await import('../src/vue/index');
    const { value: health, stop } = inScope(() => useWebGUISelector((c) => c.health));
    expect(health.value).toBeNull();

    emitClient(makeClient({ health: 11 }));
    expect(health.value).toBe(11);
    stop();
  });

  it('useWebGUIBlock and useWebGUIItem seed from the snapshot and follow their events', async () => {
    installWebgui({ block: null, item: makeItem() });
    const { useWebGUIBlock, useWebGUIItem } = await import('../src/vue/index');
    const { value, stop } = inScope(() => ({ block: useWebGUIBlock(), item: useWebGUIItem() }));
    expect(value.block.value).toBeNull();
    expect(value.item.value?.id).toBe('minecraft:compass');

    emitBlock(makeBlock({ id: 'minecraft:enchanting_table' }));
    emitItem(null);
    expect(value.block.value?.id).toBe('minecraft:enchanting_table');
    expect(value.item.value).toBeNull();
    stop();
  });

  it('useHotkey registers, delivers presses and releases, and unregisters with the scope', async () => {
    const ns = installWebgui();
    const fns = installHotkeys(ns);
    const { useHotkey } = await import('../src/vue/index');
    const press = vi.fn();
    const release = vi.fn();

    const { value: registered, stop } = inScope(() =>
      useHotkey('map', 'M', press, { description: 'Open the map', onRelease: release }),
    );
    expect(registered.value).toBe(false);
    expect(fns.registerHotkey).toHaveBeenCalledWith({ id: 'map', key: 'M', description: 'Open the map' });
    await settle();
    expect(registered.value).toBe(true);

    emitHotkey('map');
    emitHotkey('map', true);
    emitHotkey('other');
    expect(press).toHaveBeenCalledTimes(1);
    expect(release).toHaveBeenCalledTimes(1);

    stop();
    expect(fns.unregisterHotkey).toHaveBeenCalledWith('map');
    emitHotkey('map');
    expect(press).toHaveBeenCalledTimes(1);
  });

  it('useHotkey registers again when a key ref changes', async () => {
    const ns = installWebgui();
    const fns = installHotkeys(ns, (h) => h.key !== 'F3');
    const { useHotkey } = await import('../src/vue/index');
    const key = ref('M');

    const { value: registered, stop } = inScope(() => useHotkey('map', key, () => {}));
    await settle();
    expect(registered.value).toBe(true);

    key.value = 'F3';
    await nextTick();
    expect(fns.unregisterHotkey).toHaveBeenCalledWith('map');
    expect(fns.registerHotkey).toHaveBeenLastCalledWith({ id: 'map', key: 'F3' });
    await settle();
    expect(registered.value).toBe(false);
    stop();
  });

  it('useHotkey is a harmless no-op outside the mod and on an older mod', async () => {
    const { useHotkey } = await import('../src/vue/index');
    const outside = inScope(() => useHotkey('map', 'M', () => {}));
    await settle();
    expect(outside.value.value).toBe(false);
    expect(() => outside.stop()).not.toThrow();

    installWebgui();
    const older = inScope(() => useHotkey('map', () => 'M', () => {}));
    await settle();
    expect(older.value.value).toBe(false);
    expect(() => older.stop()).not.toThrow();
  });

  it('re-exports the core surface', async () => {
    const mod = await import('../src/vue/index');
    expect(typeof mod.respawn).toBe('function');
    expect(typeof mod.getToken).toBe('function');
  });

  it('useQuests loads the quests and asks again when they change', async () => {
    let n = 0;
    installServer(() => ({ ok: true, source: 'quests', quests: [{ id: `q${++n}` }] }));
    const { useQuests } = await import('../src/vue/index');
    const { value: quests, stop } = inScope(() => useQuests());
    expect(quests.value.loading).toBe(true);
    await vi.waitFor(() => expect(quests.value.data?.quests[0].id).toBe('q1'));
    serverReply('webgui:quests', { op: 'changed' });
    await vi.waitFor(() => expect(quests.value.data?.quests[0].id).toBe('q2'));
    stop();
  });
});
