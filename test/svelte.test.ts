import { describe, it, expect, vi, beforeEach } from 'vitest';
import { get } from 'svelte/store';
import { installWebgui, makeClient, makeDeath, emitClient, emitDeath } from './helpers';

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

  it('re-exports the core surface', async () => {
    const mod = await import('../src/svelte/index');
    expect(typeof mod.webguiToken).toBe('function');
    expect(typeof mod.runCommand).toBe('function');
  });
});
