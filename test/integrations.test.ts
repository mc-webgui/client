import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { installServer as server, installWebgui, serverReply as reply } from './helpers';

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.useRealTimers();
  delete (window as { webgui?: unknown }).webgui;
});

describe('request', () => {
  it('sends channel, op and id, and resolves with the answer to that id', async () => {
    const ns = server((r) => (r.op === 'balance' ? { ok: true, balance: 12.5, formatted: '$12.50', currency: '' } : undefined));
    const { getBalance } = await import('../src/integrations');
    const balance = await getBalance();
    expect(balance.formatted).toBe('$12.50');
    const sent = ns.postToGame.mock.calls[0][0] as Record<string, unknown>;
    expect(sent.channel).toBe('webgui:economy');
    expect(sent.op).toBe('balance');
    expect(typeof sent.id).toBe('string');
  });

  it('ignores answers to other requests', async () => {
    const ns = installWebgui();
    const { request } = await import('../src/integrations');
    const pending = request('webgui:economy', { op: 'balance' });
    const id = (ns.postToGame.mock.calls[0][0] as Record<string, unknown>).id;
    reply('webgui:economy', { id: 'someone-else', ok: true, balance: 1 });
    reply('webgui:economy', { op: 'balance', balance: 2 });
    reply('webgui:economy', { id, ok: true, balance: 3 });
    await expect(pending).resolves.toMatchObject({ balance: 3 });
  });

  it('rejects with the server error code and keeps the reply', async () => {
    server(() => ({ ok: false, error: 'insufficient_funds', balance: 3 }));
    const { buy, WebGUIRequestError } = await import('../src/integrations');
    const error = await buy('vip').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(WebGUIRequestError);
    expect((error as InstanceType<typeof WebGUIRequestError>).code).toBe('insufficient_funds');
    expect((error as InstanceType<typeof WebGUIRequestError>).reply.balance).toBe(3);
  });

  it('rejects with no_answer when the server stays silent', async () => {
    vi.useFakeTimers();
    installWebgui();
    const { getQuests } = await import('../src/integrations');
    const pending = getQuests().catch((e: { code: string }) => e.code);
    vi.advanceTimersByTime(5001);
    await expect(pending).resolves.toBe('no_answer');
  });

  it('rejects with not_in_mod in a normal browser tab', async () => {
    const { getRank } = await import('../src/integrations');
    await expect(getRank()).rejects.toMatchObject({ code: 'not_in_mod' });
  });
});

describe('integrations', () => {
  it('send what each server handler expects', async () => {
    const ns = server(() => ({ ok: true, values: { 'shop.vip': true } }));
    const m = await import('../src/integrations');
    await expect(m.hasPermission('shop.vip')).resolves.toBe(true);
    await m.connect('lobby');
    await m.login('hunter2');
    await m.register('hunter2', 'a@b.c');
    await m.getQuests({ completed: true });
    const sent = ns.postToGame.mock.calls.map(([p]) => {
      const { id: _id, ...rest } = p as unknown as Record<string, unknown>;
      return rest;
    });
    expect(sent).toEqual([
      { channel: 'webgui:permissions', op: 'has', permissions: ['shop.vip'] },
      { channel: 'webgui:proxy', op: 'connect', server: 'lobby' },
      { channel: 'webgui:auth', op: 'login', password: 'hunter2' },
      { channel: 'webgui:auth', op: 'register', password: 'hunter2', email: 'a@b.c' },
      { channel: 'webgui:quests', op: 'list', completed: true },
    ]);
  });

  it('hear pushes, not answers', async () => {
    installWebgui();
    const { onQuestsChange, onBalanceChange } = await import('../src/integrations');
    const quests = vi.fn();
    const balance = vi.fn();
    const offQuests = onQuestsChange(quests);
    onBalanceChange(balance);
    reply('webgui:quests', { op: 'changed' });
    reply('webgui:quests', { id: 'r1', op: 'changed' });
    reply('webgui:economy', { op: 'balance', balance: 7, formatted: '7', currency: '' });
    expect(quests).toHaveBeenCalledTimes(1);
    expect(balance).toHaveBeenCalledWith(expect.objectContaining({ balance: 7 }));
    offQuests();
    reply('webgui:quests', { op: 'changed' });
    expect(quests).toHaveBeenCalledTimes(1);
  });
});

describe('watchers', () => {
  it('load now, again on each change, and stop when told', async () => {
    let n = 0;
    const ns = server(() => ({ ok: true, source: 'quests', quests: [{ id: String(++n) }] }));
    const { watchQuests } = await import('../src/integrations');
    const states: unknown[] = [];
    const stop = watchQuests((s) => states.push(s));
    await vi.waitFor(() => expect(states).toHaveLength(1));
    expect(states[0]).toMatchObject({ loading: false, error: null, data: { quests: [{ id: '1' }] } });

    reply('webgui:quests', { op: 'changed' });
    await vi.waitFor(() => expect(states).toHaveLength(2));
    expect(states[1]).toMatchObject({ data: { quests: [{ id: '2' }] } });

    stop();
    reply('webgui:quests', { op: 'changed' });
    await new Promise((r) => setTimeout(r, 10));
    expect(states).toHaveLength(2);
    expect(ns.postToGame).toHaveBeenCalledTimes(2);
  });

  it('keep the last data next to an error', async () => {
    let fail = false;
    server(() => (fail ? { ok: false, error: 'luckperms_unavailable' } : { ok: true, primaryGroup: 'vip' }));
    const { watchRank } = await import('../src/integrations');
    const states: Array<{ data: unknown; error: { code: string } | null }> = [];
    watchRank((s) => states.push(s));
    await vi.waitFor(() => expect(states).toHaveLength(1));
    fail = true;
    reply('webgui:permissions', { op: 'changed' });
    await vi.waitFor(() => expect(states).toHaveLength(2));
    expect(states[1].error?.code).toBe('luckperms_unavailable');
    expect(states[1].data).toMatchObject({ primaryGroup: 'vip' });
  });
});
