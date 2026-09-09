import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { installWebgui, makeClient, makeDeath, emitClient, emitDeath } from './helpers';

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

  it('re-exports the core surface', async () => {
    const mod = await import('../src/react/index');
    expect(typeof mod.runCommand).toBe('function');
    expect(typeof mod.isInMod).toBe('function');
    expect(typeof mod.clientStore.subscribe).toBe('function');
  });
});
