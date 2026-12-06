export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ServerInfo {
  address?: string;
  /** Ping in ms */
  ping?: number;
}

export type WebviewMode = 'GUI_SCREEN' | 'HUD_OVERLAY' | 'NONE';

export type Gamemode = 'survival' | 'creative' | 'adventure' | 'spectator';

/** Where the player is looking, in degrees. */
export interface Look {
  /** Rotation around the vertical axis, degrees. */
  yaw: number;
  /** Up/down rotation, degrees (negative = up). */
  pitch: number;
}

/** Which side of a block a line of sight met. */
export type BlockFace = 'up' | 'down' | 'north' | 'south' | 'east' | 'west';

/**
 * What the player's crosshair is on.
 *
 * The game's own answer — the one it uses to draw the block outline and the name above a
 * mob — rather than a second ray cast with its own idea of reach. `type` is always
 * present, so a page switches on it instead of testing for a field that comes and goes.
 */
export type LookingAt =
  | { type: 'none' }
  | {
      type: 'block';
      /** Registry id, e.g. "minecraft:gold_block". */
      block: string;
      /** Whole block coordinates. */
      pos: Vec3;
      face: BlockFace;
      /**
       * Eyes to the point of contact. For a block that is its surface, so it reads about
       * half a block shorter than the distance to its centre.
       */
      distance: number;
    }
  | {
      type: 'entity';
      uuid: string;
      /** Registry id, e.g. "minecraft:zombie". */
      entityType: string;
      /** Custom name if set, otherwise the type's display name. */
      name: string;
      pos: Vec3;
      distance: number;
    };

export interface WebGUIClient {
  playerUuid: string;
  username: string;
  webviewMode: WebviewMode;
  /** Namespaced dimension key, e.g. "minecraft:overworld" */
  dimension: string;
  pos: Vec3;
  /** Head rotation (yaw/pitch), degrees. */
  look: Look;
  /**
   * Vertical field of view in degrees, as the player set it.
   *
   * The one camera value a page cannot read for itself, and what turns `pos` and `look`
   * into a projection. It is the setting rather than the momentary value: the game
   * stretches the field of view while sprinting or under a speed effect, so a marker
   * placed from this is exact standing still and drifts a little on the move.
   */
  fov: number;
  /** What the crosshair is on. Never absent; `{ type: 'none' }` when it is on nothing. */
  lookingAt: LookingAt;
  /** Current health points (0–maxHealth). */
  health: number;
  /** Maximum health points. */
  maxHealth: number;
  /** Food/hunger level (0–20). */
  food: number;
  /** Experience level. */
  xpLevel: number;
  /** Current game mode; absent if the client hasn't resolved it yet. */
  gamemode?: Gamemode;
  server?: ServerInfo;
  /**
   * The language the game is set to, e.g. "en_us" or "ru_ru" — not the operating system's,
   * which is what `navigator.language` reports. Mod 2.1.0 and newer.
   */
  language?: string;

  // What the player carries. Mod 2.6.0 and newer; absent before that.

  /** The selected hotbar slot, 0–8. */
  selectedSlot?: number;
  /** The nine hotbar slots, left to right; null for an empty slot. */
  hotbar?: (ItemStack | null)[];
  /** The 27 main inventory slots, top left to bottom right; null for an empty slot. */
  inventory?: (ItemStack | null)[];
  offhand?: ItemStack | null;
  armor?: Armor;
  /** Armor points, 0–20 and more with mods: the bar above health. */
  armorValue?: number;
  effects?: StatusEffect[];
  /** Breath left in ticks, `maxAir` (300) when not under water. */
  air?: number;
  maxAir?: number;
  /** Progress towards the next level, 0–1. */
  xpProgress?: number;

  // What is on the player's screen. Mod 2.6.0 and newer; absent before that.

  world?: WorldInfo;
  /** The boss bars on screen, top to bottom. */
  bossBars?: BossBar[];
  /** The scoreboard sidebar as the game draws it, or null when there is none. */
  sidebar?: Sidebar | null;
  /** The title on screen right now, or null. */
  title?: ScreenTitle | null;
  /** The action bar text on screen right now, or null. */
  actionBar?: string | null;
}

/** One stack of items. */
export interface ItemStack {
  /** Registry id, e.g. "minecraft:diamond_sword". */
  id: string;
  count: number;
  /** The name shown in the tooltip: the custom name if it has one. */
  name: string;
  /** Damage taken so far; only on items that can break. */
  damage?: number;
  maxDamage?: number;
  enchanted: boolean;
}

export interface Armor {
  head: ItemStack | null;
  chest: ItemStack | null;
  legs: ItemStack | null;
  feet: ItemStack | null;
}

/** A potion or beacon effect on the player. */
export interface StatusEffect {
  /** Registry id, e.g. "minecraft:speed". */
  id: string;
  /** 0 for level I, 1 for level II and so on. */
  amplifier: number;
  /** Ticks left, or -1 for an effect without an end. */
  duration: number;
  /** From a beacon or a conduit rather than a potion. */
  ambient: boolean;
}

export interface WorldInfo {
  /** Time of day in ticks, 0–23999: 0 is sunrise, 6000 noon, 18000 midnight. */
  time: number;
  /** Days since the world began. */
  day: number;
  weather: 'clear' | 'rain' | 'thunder';
  /** The biome the player stands in, e.g. "minecraft:plains". */
  biome: string;
  /** Light at the player's feet, 0–15 each. Sky light ignores the time of day. */
  light: { block: number; sky: number };
}

export interface BossBar {
  id: string;
  /** The name as plain text. */
  name: string;
  /** The name in the game's text format, colours included. */
  json: unknown;
  /** 0–1. */
  progress: number;
  color: 'pink' | 'blue' | 'red' | 'green' | 'yellow' | 'purple' | 'white';
  overlay: 'progress' | 'notched_6' | 'notched_10' | 'notched_12' | 'notched_20';
}

export interface Sidebar {
  /** The objective's name as plain text. */
  title: string;
  /** The objective's name in the game's text format. */
  json: unknown;
  /** At most 15, highest score first, as the game shows them. */
  lines: SidebarLine[];
}

export interface SidebarLine {
  /** The entry as plain text, with its team prefix and suffix. */
  text: string;
  /** The entry in the game's text format, colours included. */
  json: unknown;
  /** The score as the objective formats it; empty when it hides scores. */
  score: string;
}

export interface ScreenTitle {
  title: string;
  subtitle: string | null;
}

export interface PostToGameLog {
  channel: 'log';
  level?: 'info' | 'warn' | 'error' | 'debug';
  message: string;
}

export interface PostToGameMessage {
  channel: string;
  [key: string]: unknown;
}

export type PostToGamePayload = PostToGameLog | PostToGameMessage | string;

/**
 * The entity a player right-clicked to open the current GUI. Null when the page was opened
 * another way: by command, from a block or from an item.
 *
 * WebGUI's Paper plugin also uses it for a page bound to a WorldGuard region (2.10.0+). That one
 * has `kind: "region"`, `region`, `world` and `trigger`, and none of the entity fields.
 */
export interface WebGUIEntity {
  /** Entity UUID */
  uuid: string;
  /** Namespaced entity type, e.g. "minecraft:villager" */
  type: string;
  /** Custom name if set, otherwise the entity type's display name */
  name: string;
  pos: Vec3;
  /** The Citizens NPC id, for a page bound to an NPC on Paper. WebGUI 2.10.0+. */
  npcId?: number;
  /** The Citizens NPC's name. WebGUI 2.10.0+. */
  npcName?: string;
  /** `"region"` for a page a WorldGuard region opened on Paper. WebGUI 2.10.0+. */
  kind?: 'region';
  /** The WorldGuard region id. WebGUI 2.10.0+. */
  region?: string;
  /** The world the region is in. WebGUI 2.10.0+. */
  world?: string;
  /** Whether entering or leaving the region opened the page. WebGUI 2.10.0+. */
  trigger?: 'enter' | 'leave';
}

/**
 * The block a player used to open the current GUI, when the server bound a page to it. Null
 * when the page was opened another way. Mod 2.9.0+.
 */
export interface WebGUIBlock {
  /** Registry id, e.g. "minecraft:lectern". */
  id: string;
  /** Whole block coordinates. */
  pos: Vec3;
  /** Namespaced dimension key, e.g. "minecraft:overworld". */
  dimension: string;
}

/**
 * The item a player used to open the current GUI, when the server bound a page to it. Null
 * when the page was opened another way. Mod 2.9.0+.
 */
export interface WebGUIItem {
  /** Registry id, e.g. "minecraft:compass". */
  id: string;
  /** The name shown in the tooltip: the custom name if it has one. */
  name: string;
  count: number;
}

/** A key the HUD page asks the game to report; see {@link registerHotkey}. */
export interface WebGUIHotkey {
  /** The page's own name for it, delivered back with every press and release. */
  id: string;
  /**
   * The key, case-insensitive: a letter `"J"`, a digit `"7"`, `"F1"`–`"F25"`, `"Tab"`,
   * `"Space"`, `"Enter"`, `"Backspace"`, `"Insert"`, `"Delete"`, `"Home"`, `"End"`,
   * `"PageUp"`, `"PageDown"`, `"ArrowUp"`, `"ArrowDown"`, `"ArrowLeft"`, `"ArrowRight"`, or
   * the `KeyboardEvent.code` spellings `"KeyJ"`, `"Digit7"` and `"Numpad0"`–`"Numpad9"`.
   */
  key: string;
  /** What the key does, in words a player understands. */
  description?: string;
}

/** Payload of the "webgui:hotkey" and "webgui:hotkeyup" events. */
export interface WebGUIHotkeyEvent {
  /** The id the page registered the key under. */
  id: string;
}

/** The optional part of `useHotkey` in the React, Vue and Svelte entry points. */
export interface WebGUIHotkeyOptions {
  /** What the key does, in words a player understands. */
  description?: string;
  /** Called each time the key is released. */
  onRelease?: (event: WebGUIHotkeyEvent) => void;
}

/** The player's money, through the server's Vault economy. */
export interface WebGUIBalance {
  balance: number;
  /** As the economy writes it, e.g. "$1,250.00". */
  formatted: string;
  /** The currency's plural name, possibly empty. */
  currency: string;
}

/** Something the server lets pages sell, from `products` in its `server.json`. */
export interface WebGUIProduct {
  id: string;
  name: string;
  description: string;
  price: number;
  formatted: string;
  /** False when the player lacks the product's permission. */
  allowed: boolean;
}

/** The answer to {@link buy}: the product bought and the balance after. */
export interface WebGUIPurchase extends WebGUIBalance {
  product: string;
}

/** A LuckPerms group the player is in. */
export interface WebGUIGroup {
  name: string;
  displayName: string;
  weight: number;
}

/** The player's standing in LuckPerms. */
export interface WebGUIRank {
  primaryGroup: string;
  groups: WebGUIGroup[];
  prefix: string | null;
  suffix: string | null;
  /** The meta keys the server shares (`pageMetaKeys`); null for one the player has no value for. */
  meta: Record<string, string | null>;
}

/** A server behind the proxy. */
export interface WebGUIProxyServer {
  name: string;
  /** Players on it; missing when the proxy did not say. */
  players?: number;
}

/** The servers a page may send the player to, and the one they are on. */
export interface WebGUIServerList {
  current?: string;
  servers: WebGUIProxyServer[];
}

/** Where the player stands with AuthMe, and what its settings ask of a password. */
export interface WebGUIAuthStatus {
  loggedIn: boolean;
  registered: boolean;
  registrationEnabled: boolean;
  /** Registering needs an email as well as the password. */
  emailRequired: boolean;
  /** Registering takes an email, but does not need one. */
  emailOptional: boolean;
  minPasswordLength: number;
  maxPasswordLength: number;
  /** How long AuthMe waits for the login before it kicks the player; 0 for no limit. */
  timeoutSeconds: number;
}

/** One step of a quest. */
export interface WebGUIQuestObjective {
  /** Present when the quest plugin names its objectives (BetonQuest). */
  id?: string;
  text: string;
  /** How far along the player is; absent for an objective that does not count. */
  progress?: number;
  goal?: number;
  done: boolean;
}

/**
 * A quest the player has. From BetonQuest, which has no quest objects, it is a quest package
 * with the objectives the player has running in it.
 */
export interface WebGUIQuest {
  id: string;
  name: string;
  description: string;
  completed: boolean;
  objectives: WebGUIQuestObjective[];
}

/** The answer to {@link getQuests}. */
export interface WebGUIQuestLog {
  /** The quest plugin: "quests" (PikaMug's Quests) or "betonquest". */
  source: 'quests' | 'betonquest';
  quests: WebGUIQuest[];
  /** BetonQuest's journal entries as text; absent with other quest plugins. */
  journal?: string[];
}

/**
 * What killed a player. "environment" covers falling, drowning, fire — anything with no
 * entity behind it.
 */
export type WebGUIKillerType = 'player' | 'mob' | 'environment';

export interface WebGUIKiller {
  type: WebGUIKillerType;
  /** Display name: the player's name, or the mob's. Null when type is "environment". */
  name: string | null;
  /** The killer's UUID. Null when type is "environment". */
  uuid: string | null;
  /** Registry id such as "minecraft:zombie". Mobs only — a player's type is already "player". */
  entityType?: string;
}

/** A toast in the corner of the screen, drawn like an advancement. */
export interface WebGUIToast {
  title: string;
  /** The line below the title. */
  description?: string;
  /** An item id such as "minecraft:diamond", drawn as the icon. */
  icon?: string;
  /** How long it stays up, in ms: 1000–30000, 5000 by default. */
  duration?: number;
}

/**
 * A vanilla HUD element a page can hide with {@link hideVanilla}. `health` is the hearts, armor,
 * food and air together; `hotbar` is the nine slots and the offhand slot.
 */
export type VanillaHudElement =
  | 'hotbar'
  | 'health'
  | 'effects'
  | 'crosshair'
  | 'bossbar'
  | 'sidebar'
  | 'title'
  | 'actionbar';

/** How {@link playSound} plays a sound. */
export interface WebGUISoundOptions {
  /** 0–1, 1 by default. The game's own buttons play their click at 0.25. */
  volume?: number;
  /** 0.5–2, 1 by default. */
  pitch?: number;
}

/** One chat message, as the "webgui:chat" event delivers it to a page from a trusted origin. */
export interface WebGUIChatMessage {
  /** The message as plain text. */
  text: string;
  /** The message in the game's JSON text format, with its colours. Null if it could not be encoded. */
  json: unknown;
  /** "chat" for a player's message, "system" for anything else. */
  type: 'chat' | 'system';
  /** Who sent it; present for a player's message. */
  sender?: { uuid: string; name?: string };
}

/** Payload of the "webgui:death" event, fired on the page that replaced the death screen. */
export interface WebGUIDeath {
  killer: WebGUIKiller;
  /** Vanilla damage type id: "mob", "player", "fall", "lava", … */
  cause: string;
  /** The death message vanilla would have shown, e.g. "Steve was slain by Zombie". */
  deathMessage: string;
  hardcore: boolean;
  /** False on hardcore — do not offer a respawn button, it will not work. */
  canRespawn: boolean;
}

/** The screen in the world a page is on; see {@link WebGUINamespace.screen}. */
export interface WebGUIScreen {
  /** The id the server placed it under. */
  id: string;
  /** In blocks. */
  width: number;
  /** In blocks. */
  height: number;
}

export interface WebGUINamespace {
  client?: WebGUIClient;
  /** True on the HUD overlay, false on a full-screen page or a screen in the world. */
  isHud?: boolean;
  /**
   * The HUD layer this page is in: "main" for the main HUD, or the name the server gave a layer
   * beside it. Null on a full-screen page or a screen in the world. Mod 2.11.0+.
   */
  hudLayer?: string | null;
  /**
   * Set on a page shown on a screen in the world, absent everywhere else. Events such a page
   * sends reach the server with a "screen" field holding this id. Mod 2.7.0+.
   */
  screen?: WebGUIScreen;
  /** Set when the GUI was opened by interacting with an entity; null otherwise. */
  entity?: WebGUIEntity | null;
  /** Set when the GUI was opened from a block the server bound a page to; null otherwise. Mod 2.9.0+. */
  block?: WebGUIBlock | null;
  /** Set when the GUI was opened from an item the server bound a page to; null otherwise. Mod 2.9.0+. */
  item?: WebGUIItem | null;
  postToGame: (payload: PostToGamePayload) => void;
  closeGui: () => void;
  /** Respawns the player. Only meaningful on the page that replaced the death screen. */
  respawn?: () => void;
  /** The death that opened this page, left here by the mod so late-loading code can read it. */
  death?: WebGUIDeath | null;
  /** Subscribe to a named event emitted by the server via {@code WebviewApi.emitToPage}. */
  on: (eventName: string, handler: (data: unknown) => void) => void;
  /** Unsubscribe a previously registered handler. */
  off: (eventName: string, handler: (data: unknown) => void) => void;
  onClientInfo?: (client: WebGUIClient) => void;
  /** Base URL of the game's own resources: append "namespace/path". Mod 2.1.0+. */
  gameAssets?: string;
  /** A stylesheet declaring the game's font as font-family "Minecraft". Mod 2.1.0+. */
  gameFont?: string;
  /** Shows a toast that outlives the page. Mod 2.1.0+. */
  showToast?: (toast: WebGUIToast) => void;
  /** Hides the vanilla HUD elements this page draws itself. Mod 2.6.0+. */
  hideVanilla?: (elements: VanillaHudElement[]) => void;
  /** Plays a game sound under the player's volume settings. Mod 2.6.0+. */
  playSound?: (id: string, options?: WebGUISoundOptions) => void;
  /** Says something in chat as the player; trusted origins only. Mod 2.1.0+. */
  sendChat?: (message: string) => void;
  /** Asks the game to report a key to the HUD page; resolves whether it will. Mod 2.9.0+. */
  registerHotkey?: (hotkey: WebGUIHotkey) => Promise<boolean>;
  /** Stops reporting a key registered with registerHotkey. Mod 2.9.0+. */
  unregisterHotkey?: (id: string) => void;
  /** Values of the server's shared placeholders. Mod 2.1.0+. */
  resolvePlaceholders?: (keys: string[]) => Promise<Record<string, string | null>>;
  /** @internal handler registry used by on/off */
  _hs?: Record<string, Array<{ f: (data: unknown) => void; w: EventListener }>>;
}

declare global {
  interface Window {
    /** Injected by the WebGUI mod. Undefined in a normal browser tab. */
    webgui?: WebGUINamespace;
  }

  interface WindowEventMap {
    'webgui:client': CustomEvent<WebGUIClient>;
    'webgui:entity': CustomEvent<WebGUIEntity | null>;
    'webgui:block': CustomEvent<WebGUIBlock | null>;
    'webgui:item': CustomEvent<WebGUIItem | null>;
    'webgui:hotkey': CustomEvent<WebGUIHotkeyEvent>;
    'webgui:hotkeyup': CustomEvent<WebGUIHotkeyEvent>;
    'webgui:death': CustomEvent<WebGUIDeath>;
    'webgui:chat': CustomEvent<WebGUIChatMessage>;
  }
}
