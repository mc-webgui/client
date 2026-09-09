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

export interface WebGUIClient {
  playerUuid: string;
  username: string;
  webviewMode: WebviewMode;
  /** Namespaced dimension key, e.g. "minecraft:overworld" */
  dimension: string;
  pos: Vec3;
  /** Head rotation (yaw/pitch), degrees. */
  look: Look;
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

/** The entity a player right-clicked to open the current GUI. Null when opened via command. */
export interface WebGUIEntity {
  /** Entity UUID */
  uuid: string;
  /** Namespaced entity type, e.g. "minecraft:villager" */
  type: string;
  /** Custom name if set, otherwise the entity type's display name */
  name: string;
  pos: Vec3;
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

export interface WebGUINamespace {
  client?: WebGUIClient;
  /** Set when the GUI was opened by interacting with an entity; null otherwise. */
  entity?: WebGUIEntity | null;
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
    'webgui:death': CustomEvent<WebGUIDeath>;
  }
}
