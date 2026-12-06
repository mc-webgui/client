import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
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

beforeEach(() => {
  vi.resetModules();
});

describe('react bindings', () => {
  it('useWebGUIClient tracks the client', async () => {
    const { useWebGUIClient } = await import('../src/react/index');
    const { result } = renderHook(() => useWebGUIClient());
    expect(result.current).toBeNull();

    const client = makeClient({ username: 'Alex' });
    act(() => emitClient(client));
    expect(result.current).toEqual(client);
  });

  it('useWebGUIDeath picks up a death that fired before the component mounted', async () => {
    const death = makeDeath();
    installWebgui({ death });
    const { useWebGUIDeath } = await import('../src/react/index');
    const { result } = renderHook(() => useWebGUIDeath());
    expect(result.current).toEqual(death);
  });

  it('useWebGUIDeath tracks a later death event', async () => {
    const { useWebGUIDeath } = await import('../src/react/index');
    const { result } = renderHook(() => useWebGUIDeath());
    expect(result.current).toBeNull();

    const death = makeDeath({ killer: { type: 'player', name: 'Alex', uuid: 'u' } });
    act(() => emitDeath(death));
    expect(result.current?.killer.type).toBe('player');
  });

  it('useWebGUISelector re-renders only when its slice changes', async () => {
    const { useWebGUISelector } = await import('../src/react/index');
    const selector = (c: ReturnType<typeof makeClient>) => c.health;
    let renders = 0;

    const { result } = renderHook(() => {
      renders += 1;
      return useWebGUISelector(selector);
    });

    act(() => emitClient(makeClient({ health: 20, pos: { x: 0, y: 64, z: 0 } })));
    expect(result.current).toBe(20);
    const after = renders;

    // Movement only: health is untouched, so nothing should re-render.
    act(() => emitClient(makeClient({ health: 20, pos: { x: 9, y: 64, z: 9 } })));
    expect(renders).toBe(after);

    act(() => emitClient(makeClient({ health: 6 })));
    expect(result.current).toBe(6);
  });

  it('two selectors with different shapes do not share state', async () => {
    const { useWebGUISelector } = await import('../src/react/index');
    const health = (c: ReturnType<typeof makeClient>) => c.health;
    const food = (c: ReturnType<typeof makeClient>) => c.food;

    const a = renderHook(() => useWebGUISelector(health));
    const b = renderHook(() => useWebGUISelector(food));

    act(() => emitClient(makeClient({ health: 12, food: 3 })));
    expect(a.result.current).toBe(12);
    expect(b.result.current).toBe(3);
  });

  it('useRespawn calls through to the mod', async () => {
    const ns = installWebgui();
    const { useRespawn } = await import('../src/react/index');
    const { result } = renderHook(() => useRespawn());
    act(() => result.current());
    expect(ns.respawn).toHaveBeenCalled();
  });

  it('useWebGUIToken reads the URL', async () => {
    window.history.replaceState({}, '', '/?webgui_token=tok');
    const { useWebGUIToken } = await import('../src/react/index');
    const { result } = renderHook(() => useWebGUIToken());
    expect(result.current).toBe('tok');
  });

  it('useWebGUIEvent unsubscribes on unmount', async () => {
    const { useWebGUIEvent } = await import('../src/react/index');
    const handler = vi.fn();
    const { unmount } = renderHook(() => useWebGUIEvent('wallet', handler));

    act(() => {
      window.dispatchEvent(new CustomEvent('webgui:wallet', { detail: 1 }));
    });
    expect(handler).toHaveBeenCalledTimes(1);

    unmount();
    window.dispatchEvent(new CustomEvent('webgui:wallet', { detail: 2 }));
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('useWebGUIBlock and useWebGUIItem seed from the snapshot and follow their events', async () => {
    installWebgui({ block: makeBlock(), item: null });
    const { useWebGUIBlock, useWebGUIItem } = await import('../src/react/index');
    const block = renderHook(() => useWebGUIBlock());
    const item = renderHook(() => useWebGUIItem());
    expect(block.result.current?.id).toBe('minecraft:lectern');
    expect(item.result.current).toBeNull();

    act(() => {
      emitBlock(null);
      emitItem(makeItem({ name: 'Warp Compass' }));
    });
    expect(block.result.current).toBeNull();
    expect(item.result.current?.name).toBe('Warp Compass');
  });

  it('useHotkey registers on mount, delivers presses and releases, and unregisters on unmount', async () => {
    const ns = installWebgui();
    const fns = installHotkeys(ns);
    const { useHotkey } = await import('../src/react/index');
    const press = vi.fn();
    const release = vi.fn();

    const { result, unmount } = renderHook(() =>
      useHotkey('map', 'M', press, { description: 'Open the map', onRelease: release }),
    );
    expect(result.current).toBe(false);
    expect(fns.registerHotkey).toHaveBeenCalledWith({ id: 'map', key: 'M', description: 'Open the map' });
    await waitFor(() => expect(result.current).toBe(true));

    act(() => emitHotkey('map'));
    act(() => emitHotkey('map', true));
    act(() => emitHotkey('other'));
    expect(press).toHaveBeenCalledTimes(1);
    expect(release).toHaveBeenCalledTimes(1);

    unmount();
    expect(fns.unregisterHotkey).toHaveBeenCalledWith('map');
    emitHotkey('map');
    expect(press).toHaveBeenCalledTimes(1);
  });

  it('useHotkey registers again when the key changes, but not when the handler does', async () => {
    const ns = installWebgui();
    const fns = installHotkeys(ns, (h) => h.key !== 'F3');
    const { useHotkey } = await import('../src/react/index');
    const first = vi.fn();
    const second = vi.fn();

    const { result, rerender } = renderHook(
      ({ key, onPress }) => useHotkey('map', key, onPress),
      { initialProps: { key: 'M', onPress: first } },
    );
    await waitFor(() => expect(result.current).toBe(true));

    rerender({ key: 'M', onPress: second });
    expect(fns.registerHotkey).toHaveBeenCalledTimes(1);
    act(() => emitHotkey('map'));
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);

    rerender({ key: 'F3', onPress: second });
    expect(fns.unregisterHotkey).toHaveBeenCalledWith('map');
    expect(fns.registerHotkey).toHaveBeenLastCalledWith({ id: 'map', key: 'F3' });
    expect(fns.unregisterHotkey.mock.invocationCallOrder[0]).toBeLessThan(
      fns.registerHotkey.mock.invocationCallOrder[1],
    );
    await waitFor(() => expect(fns.registerHotkey).toHaveBeenCalledTimes(2));
    await act(async () => {});
    expect(result.current).toBe(false);
  });

  it('useHotkey is a harmless no-op outside the mod and on an older mod', async () => {
    const { useHotkey } = await import('../src/react/index');
    const press = vi.fn();
    const outside = renderHook(() => useHotkey('map', 'M', press));
    await act(async () => {});
    expect(outside.result.current).toBe(false);
    expect(() => outside.unmount()).not.toThrow();

    installWebgui();
    const older = renderHook(() => useHotkey('map', 'M', press));
    await act(async () => {});
    expect(older.result.current).toBe(false);
    expect(() => older.unmount()).not.toThrow();
  });

  it('re-exports the core surface', async () => {
    const mod = await import('../src/react/index');
    expect(typeof mod.runCommand).toBe('function');
    expect(typeof mod.isInMod).toBe('function');
    expect(typeof mod.clientStore.subscribe).toBe('function');
  });

  it('useBalance loads the balance and follows purchases', async () => {
    let balance = 10;
    installServer(() => ({ ok: true, balance, formatted: `$${balance}`, currency: '' }));
    const { useBalance } = await import('../src/react/index');
    const { result } = renderHook(() => useBalance());
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.data?.formatted).toBe('$10'));
    balance = 4;
    act(() => serverReply('webgui:economy', { op: 'balance', balance: 4 }));
    await waitFor(() => expect(result.current.data?.formatted).toBe('$4'));
  });

  it('usePermission is null until the server answers', async () => {
    installServer((r) => ({ ok: true, values: { [String((r.permissions as string[])[0])]: true } }));
    const { usePermission } = await import('../src/react/index');
    const { result } = renderHook(() => usePermission('shop.vip'));
    expect(result.current).toBeNull();
    await waitFor(() => expect(result.current).toBe(true));
  });
});
