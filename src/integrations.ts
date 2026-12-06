import { onWebGUIEvent } from './utils';
import type {
  WebGUIAuthStatus,
  WebGUIBalance,
  WebGUIProduct,
  WebGUIPurchase,
  WebGUIQuestLog,
  WebGUIRank,
  WebGUIServerList,
} from './types';

/**
 * A request to the server's WebGUI plugin that it answered with an error. `code` is a short
 * machine-readable reason, such as `insufficient_funds` or `server_not_allowed`.
 */
export class WebGUIRequestError extends Error {
  readonly code: string;
  readonly reply: Record<string, unknown>;

  constructor(code: string, reply: Record<string, unknown> = {}) {
    super(code);
    this.name = 'WebGUIRequestError';
    this.code = code;
    this.reply = reply;
  }
}

let counter = 0;

/**
 * Asks the server's WebGUI plugin something on one of its channels and resolves with the answer.
 * Rejects with a {@link WebGUIRequestError} when the server answers with an error, `no_answer`
 * when it does not answer in time (a server without the plugin, or one too old), and
 * `not_in_mod` outside the mod.
 *
 * The integrations below are built on it; a page needs it only for a channel of its own.
 */
export function request<T = Record<string, unknown>>(
  channel: string,
  payload: Record<string, unknown> = {},
  timeoutMs = 5000,
): Promise<T> {
  if (typeof globalThis.window === 'undefined' || !globalThis.window.webgui) {
    return Promise.reject(new WebGUIRequestError('not_in_mod'));
  }
  const id = `r${Date.now().toString(36)}${(counter++).toString(36)}`;
  return new Promise<T>((resolve, reject) => {
    const off = onWebGUIEvent<Record<string, unknown> | null>(channel, (reply) => {
      if (!reply || reply.id !== id) return;
      off();
      clearTimeout(timer);
      if (reply.ok === false || typeof reply.error === 'string') {
        reject(new WebGUIRequestError(String(reply.error ?? 'error'), reply));
      } else {
        resolve(reply as T);
      }
    });
    const timer = setTimeout(() => {
      off();
      reject(new WebGUIRequestError('no_answer'));
    }, timeoutMs);
    globalThis.window.webgui!.postToGame({ ...payload, channel, id } as never);
  });
}

/** Messages the server sends on a channel by itself, not as an answer: those without an id. */
function onPush<T>(channel: string, op: string, handler: (data: T) => void): () => void {
  return onWebGUIEvent<Record<string, unknown> | null>(channel, (data) => {
    if (data && data.id === undefined && data.op === op) handler(data as T);
  });
}

// ---- Economy (Vault) -------------------------------------------------------------------

/**
 * The player's balance, through Vault. Rejects with `economy_unavailable` when the server has
 * no economy plugin.
 */
export function getBalance(): Promise<WebGUIBalance> {
  return request<WebGUIBalance>('webgui:economy', { op: 'balance' });
}

/**
 * What the server lets pages sell (`products` in its `server.json`), with the player's balance.
 * `allowed` is false for a product the player lacks the permission for.
 */
export function getProducts(): Promise<WebGUIBalance & { products: WebGUIProduct[] }> {
  return request('webgui:economy', { op: 'products' });
}

/**
 * Buys a product the server lists. The server checks the permission and the balance, takes the
 * money and runs the product's commands; the page only names it. Rejects with
 * `unknown_product`, `no_permission`, `insufficient_funds` (the reply carries the balance),
 * `payment_failed` or `delivery_failed` (the money was given back).
 *
 * @example
 * try { await buy('vip_kit'); showToast({ title: 'Bought!' }); }
 * catch (e) { if (e.code === 'insufficient_funds') ... }
 */
export function buy(productId: string): Promise<WebGUIPurchase> {
  return request<WebGUIPurchase>('webgui:economy', { op: 'buy', product: productId });
}

/** Called with the new balance after the player buys something, from any page. */
export function onBalanceChange(handler: (balance: WebGUIBalance) => void): () => void {
  return onPush('webgui:economy', 'balance', handler);
}

// ---- Permissions (LuckPerms) -----------------------------------------------------------

/**
 * Whether the player has each permission, up to 64 at a time. Works with any permissions
 * plugin. For showing and hiding things only: the server must still check on the action.
 */
export async function hasPermissions(permissions: string[]): Promise<Record<string, boolean>> {
  const reply = await request<{ values: Record<string, boolean> }>('webgui:permissions', {
    op: 'has',
    permissions,
  });
  return reply.values ?? {};
}

/** Whether the player has one permission. */
export async function hasPermission(permission: string): Promise<boolean> {
  return (await hasPermissions([permission]))[permission] === true;
}

/**
 * The player's primary group, groups, prefix, suffix and the meta keys the server shares
 * (`pageMetaKeys`), from LuckPerms. Rejects with `luckperms_unavailable` without it.
 */
export function getRank(): Promise<WebGUIRank> {
  return request<WebGUIRank>('webgui:permissions', { op: 'info' });
}

/** Called when the player's permissions or groups change (LuckPerms), to ask again. */
export function onPermissionsChange(handler: () => void): () => void {
  return onPush('webgui:permissions', 'changed', () => handler());
}

// ---- Proxy (Velocity, BungeeCord) ------------------------------------------------------

/**
 * The servers behind the proxy the page may send the player to (`proxyServers`), with their
 * player counts, and the server the player is on. Rejects with `no_proxy` when the server is
 * not behind Velocity or BungeeCord.
 */
export function getServers(): Promise<WebGUIServerList> {
  return request<WebGUIServerList>('webgui:proxy', { op: 'servers' });
}

/**
 * Sends the player to another server behind the proxy. Rejects with `server_not_allowed` for a
 * server `proxyServers` does not list.
 */
export async function connect(server: string): Promise<void> {
  await request('webgui:proxy', { op: 'connect', server });
}

// ---- Login (AuthMe) --------------------------------------------------------------------

/**
 * Whether the player has logged in with AuthMe, whether they are registered, and what a
 * password must look like. Rejects with `no_answer` on a server without AuthMe.
 */
export function getAuthStatus(): Promise<WebGUIAuthStatus> {
  return request<WebGUIAuthStatus>('webgui:auth', { op: 'status' });
}

/**
 * Logs the player in with AuthMe, which checks the password with its own protections
 * (attempt limits, captcha). Rejects with `wrong_password`, `already_logged_in`,
 * `invalid_password` (characters a password cannot have) or `refused` (AuthMe turned it down,
 * for example asking for a captcha first; it says why in chat).
 */
export async function login(password: string): Promise<void> {
  await request('webgui:auth', { op: 'login', password }, 10000);
}

/**
 * Registers the player with AuthMe and logs them in. Pass `email` when
 * {@link WebGUIAuthStatus.emailRequired} is set. Rejects with `password_too_short`,
 * `password_too_long`, `email_required`, `already_logged_in`, `invalid_password` or `refused`.
 */
export async function register(password: string, email?: string): Promise<void> {
  await request('webgui:auth', email ? { op: 'register', password, email } : { op: 'register', password }, 10000);
}

// ---- Quests (Quests, BetonQuest) -------------------------------------------------------

/**
 * The player's quests and their objectives. Pass `completed: true` to also get the quests the
 * player has finished (PikaMug's Quests). Rejects with `quests_unavailable` on a server
 * without a supported quest plugin.
 */
export function getQuests(options: { completed?: boolean } = {}): Promise<WebGUIQuestLog> {
  return request<WebGUIQuestLog>('webgui:quests', { op: 'list', completed: options.completed === true });
}

/** Called when the player's quests change: one started, advanced, finished or dropped. */
export function onQuestsChange(handler: () => void): () => void {
  return onPush('webgui:quests', 'changed', () => handler());
}

// ---- Live values -----------------------------------------------------------------------

/** A value the page asks the server for and keeps up to date. */
export interface WebGUIRemote<T> {
  /** The latest answer; it stays while a new one is on its way. */
  data: T | null;
  /** Why the latest request failed; null after one that worked. */
  error: WebGUIRequestError | null;
  /** True until the first answer or error. */
  loading: boolean;
}

/** The state of a live value before anything has come back. */
export function remoteLoading<T>(): WebGUIRemote<T> {
  return { data: null, error: null, loading: true };
}

/**
 * Loads a value now and again whenever `subscribe` says it changed, calling `handler` with each
 * result. Answers that arrive after a newer request was sent, or after the returned function
 * was called, are dropped.
 */
function watchRemote<T>(
  load: () => Promise<T>,
  subscribe: (changed: () => void) => () => void,
  handler: (state: WebGUIRemote<T>) => void,
): () => void {
  let stopped = false;
  let latest = 0;
  let data: T | null = null;
  const run = () => {
    const n = ++latest;
    load().then(
      (value) => {
        if (stopped || n !== latest) return;
        data = value;
        handler({ data, error: null, loading: false });
      },
      (e: unknown) => {
        if (stopped || n !== latest) return;
        const error = e instanceof WebGUIRequestError ? e : new WebGUIRequestError(String(e));
        handler({ data, error, loading: false });
      },
    );
  };
  const off = subscribe(run);
  run();
  return () => {
    stopped = true;
    off();
  };
}

/**
 * Follows the player's balance: now, and again after each purchase.
 *
 * @returns a function that stops following it
 */
export function watchBalance(handler: (state: WebGUIRemote<WebGUIBalance>) => void): () => void {
  return watchRemote(getBalance, (changed) => onBalanceChange(changed), handler);
}

/**
 * Follows the player's quests: now, and again each time one starts, advances, finishes or is
 * dropped.
 *
 * @returns a function that stops following them
 */
export function watchQuests(
  handler: (state: WebGUIRemote<WebGUIQuestLog>) => void,
  options: { completed?: boolean } = {},
): () => void {
  return watchRemote(() => getQuests(options), onQuestsChange, handler);
}

/**
 * Follows the player's LuckPerms groups, prefix, suffix and meta.
 *
 * @returns a function that stops following them
 */
export function watchRank(handler: (state: WebGUIRemote<WebGUIRank>) => void): () => void {
  return watchRemote(getRank, onPermissionsChange, handler);
}

/**
 * Follows whether the player has each permission; asked again when LuckPerms says their
 * permissions changed.
 *
 * @returns a function that stops following them
 */
export function watchPermissions(
  permissions: string[],
  handler: (state: WebGUIRemote<Record<string, boolean>>) => void,
): () => void {
  const list = [...permissions];
  return watchRemote(() => hasPermissions(list), onPermissionsChange, handler);
}
