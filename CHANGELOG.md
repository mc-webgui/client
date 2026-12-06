# Changelog

## 1.14.0 - 2026-12-07

For WebGUI 2.11.0, which shows several HUD pages at once.

### Added

- `window.webgui.hudLayer`: the HUD layer the page is in, `"main"` or the name the server gave it,
  and `null` outside a HUD.

### Changed

- `closeGui()` from a HUD page closes only its own layer on WebGUI 2.11.0 and newer.

## 1.13.0 - 2026-12-07

For WebGUI 2.10.0. The new functions talk to WebGUI's Paper plugin, and the permission ones also to
the mod on a server with LuckPerms; a server without them answers nothing, and the promises reject
with `no_answer`.

### Added

- **Server plugins, from the page.** Functions that ask the server's plugins through WebGUI and
  resolve with the answer:
  - Vault: `getBalance()`, `getProducts()`, `buy(productId)` and `onBalanceChange(fn)`.
  - LuckPerms: `hasPermissions(list)`, `hasPermission(name)`, `getRank()` and
    `onPermissionsChange(fn)`.
  - Velocity and BungeeCord: `getServers()` and `connect(server)`.
  - AuthMe: `getAuthStatus()`, `login(password)` and `register(password, email?)`.
  - Quests and BetonQuest: `getQuests({ completed? })` and `onQuestsChange(fn)`.
  - A failure rejects with `WebGUIRequestError`, whose `code` is the server's reason, `no_answer`
    or `not_in_mod`, and whose `reply` is what the server sent.
  - `request(channel, payload, timeoutMs?)`, the request these are built on.
- **Live values.** `watchBalance`, `watchRank`, `watchPermissions` and `watchQuests` load a value and
  load it again whenever the server says it changed, as `WebGUIRemote` (`{ data, error, loading }`).
  React and Vue: `useBalance()`, `useRank()`, `usePermissions(list)`, `usePermission(name)` and
  `useQuests()`. Svelte: `webguiBalance`, `webguiRank`, `webguiPermissions(list)` and
  `webguiQuests()`.
- `WebGUIEntity` fields for WebGUI 2.10.0's Paper plugin: `npcId` and `npcName` for a page bound
  to a Citizens NPC, and `kind: "region"`, `region`, `world` and `trigger` for a page a WorldGuard
  region opened. The region one has none of the entity fields.
- Types: `WebGUIBalance`, `WebGUIProduct`, `WebGUIPurchase`, `WebGUIGroup`, `WebGUIRank`,
  `WebGUIProxyServer`, `WebGUIServerList`, `WebGUIAuthStatus`, `WebGUIQuest`,
  `WebGUIQuestObjective`, `WebGUIQuestLog` and `WebGUIRemote`.

## 1.12.0 - 2026-12-06

For WebGUI 2.9.0. Against an older mod `blockStore` and `itemStore` stay null,
`registerHotkey` resolves false and the hotkey bindings do nothing.

### Added

- **What opened the page: a block or an item.** `blockStore` (`{ id, pos, dimension }`) and
  `itemStore` (`{ id, name, count }`) hold the block or item a page was opened from when the
  server bound a page to it, alongside `entityStore`; at most one of the three is set. React
  and Vue: `useWebGUIBlock()` and `useWebGUIItem()`; Svelte: `webguiBlock` and `webguiItem`.
  With the `WebGUIBlock` and `WebGUIItem` types and the `webgui:block` and `webgui:item`
  events.
- **Hotkeys for the HUD page.** `registerHotkey({ id, key, description })` asks the game to
  report a key to the HUD page while no game screen is open, and resolves whether it will;
  `unregisterHotkey(id)` gives it back; `onHotkey(id, onPress, onRelease?)` listens for the
  `webgui:hotkey` and `webgui:hotkeyup` events. Key names such as `"J"`, `"F6"`, `"PageUp"`
  or `"Numpad0"`, case-insensitive.
- React and Vue: `useHotkey(id, key, onPress, { description, onRelease })`, which registers
  the key while the component is mounted, registers it again when `id` or `key` change, and
  returns whether it is bound. Svelte: `webguiHotkey(...)`, a readable store of the same that
  registers the key while it has subscribers.
- `WebGUIHotkey`, `WebGUIHotkeyEvent` and `WebGUIHotkeyOptions` types, and `block`, `item`,
  `registerHotkey` and `unregisterHotkey` on the `WebGUINamespace` type.

## 1.11.0 - 2026-12-03

For WebGUI 2.7.0. Against an older mod `worldScreen()` is always null.

### Added

- **`worldScreen()`** — the screen in the world a page is on, `{ id, width, height }`, or null
  on a GUI, on the HUD and outside the game, with the `WebGUIScreen` type. Events a page on a
  screen sends reach the server with a `"screen"` field holding its id.
- `isHud` and `screen` on the `WebGUINamespace` type.

## 1.10.0 - 2026-12-02

For WebGUI 2.6.0. Against an older mod `playSound` and `hideVanilla` are no-ops and the new client fields are absent.

### Added

- **`playSound(id, { volume, pitch })`** — plays one of the game's sounds, such as
  `minecraft:ui.button.click`, under the player's own volume settings. Volume 0–1 and pitch
  0.5–2, both 1 by default; twenty a second at most.
- React and Vue: `usePlaySound()`.
- **`hideVanilla(elements)`** — hides the vanilla HUD elements a page draws itself
  (`hotbar`, `health`, `effects`, `crosshair`, `bossbar`, `sidebar`, `title`, `actionbar`),
  while that page is on screen, with the `VanillaHudElement` type. React and Vue:
  `useHideVanilla(elements)`, which shows them again when the component unmounts.
- **What the player carries, in `WebGUIClient`:** `selectedSlot`, `hotbar`, `inventory`,
  `offhand`, `armor`, `armorValue`, `effects`, `air`, `maxAir` and `xpProgress`, with the
  `ItemStack`, `Armor` and `StatusEffect` types.
- **What is on the player's screen, in `WebGUIClient`:** `world` (time, day, weather, biome,
  light), `bossBars`, `sidebar`, `title` and `actionBar`, with the `WorldInfo`, `BossBar`,
  `Sidebar`, `SidebarLine` and `ScreenTitle` types. All optional: an older mod does not send them.

## 1.9.0 - 2026-12-01

For WebGUI 2.1.0. Everything here is a no-op, or rejects, against an older mod, so a page
can use it and still run on a server that has not updated.

### Added

- **`showToast({ title, description, icon, duration })`** — a toast drawn like an
  advancement, with an item for an icon. It outlives the page.
- **`sendChat(message)`** and **`onChat(handler)`** — say something in chat as the player,
  and hear every message the player receives, as `WebGUIChatMessage`
  (`{ text, json, type, sender? }`). Pages from a trusted origin only.
- **`resolvePlaceholders(keys)`** — the values of the Text Placeholder API placeholders the
  server shares in `pagePlaceholders`.
- **`gameAsset(id)`** — the URL of one of the game's own resources, e.g.
  `gameAsset('minecraft:textures/item/diamond.png')`, as the player's resource packs have it.
- **`client.language`** — the language the game is set to.
- **`loadGameFont()`** — loads the game's own font, built by the mod from the player's
  resource packs, and resolves with its family name, `"Minecraft"`.
- React and Vue: `useShowToast()` and `useSendChat()`.

## 1.8.0 - 2026-09-10

First release. Replaces `@webgui/react`, `@webgui/vue` and `@webgui/svelte`, which were
three parallel implementations of the same logic and had to be updated in lockstep for
every new event the mod gained. Those packages now re-export this one, so existing installs
keep working.

### Added

- **Framework-agnostic core.** `clientStore`, `entityStore`, `deathStore` and
  `selectorStore`, plus `postToGame`, `closeGui`, `runCommand`, `respawn`, `isInMod`,
  `isReady`, `getToken` and `onWebGUIEvent` — usable from plain JavaScript with no
  framework installed.
- **Subpath entry points** `@webgui/client/react`, `/vue` and `/svelte`. All three share
  one copy of the core, so a page that imports both the core and a framework entry sees
  one store, not two with different values.
- **`webgui:death` support** across all four entry points: `deathStore`,
  `useWebGUIDeath()` (React, Vue), `webguiDeath` (Svelte), and `respawn()` /
  `useRespawn()`. Requires WebGUI 1.7.1 on the server.
- React, Vue and Svelte are **optional** peer dependencies: installing the package adds
  nothing to a plain-JS project.

### Changed

- Stores now seed from `window.webgui` at import time, so a bundle that starts listening
  after the mod already fired an event still sees the value. This is what makes
  `webgui:death` — which fires exactly once, right after the document loads — reliable.

### Migrating

Names are unchanged; the import path is usually the only edit.

```diff
- import { useWebGUIClient } from '@webgui/react'
+ import { useWebGUIClient } from '@webgui/client/react'
```

Mixing both during a gradual migration is safe — the old packages re-export this one.
