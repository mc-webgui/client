import { describe, it, expect, vi, beforeEach } from 'vitest';
import { effectScope } from 'vue';
import { installWebgui, makeClient, makeDeath, emitClient, emitDeath } from './helpers';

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

  it('re-exports the core surface', async () => {
    const mod = await import('../src/vue/index');
    expect(typeof mod.respawn).toBe('function');
    expect(typeof mod.getToken).toBe('function');
  });
});
