# @webgui/client

One library for the [WebGUI](https://webgui.space) Minecraft mod. A framework-agnostic
core, plus React, Vue and Svelte bindings that are thin wrappers over it.

Replaces `@webgui/react`, `@webgui/vue` and `@webgui/svelte`, which were three parallel
implementations of the same logic and had to be updated in lockstep every time the mod
gained an event. Those packages still work and now re-export this one.

```bash
npm install @webgui/client
```

React, Vue and Svelte are optional peer dependencies — importing the core pulls in none of
them.

## Plain JavaScript

```js
import { clientStore, deathStore, runCommand, respawn, isInMod } from '@webgui/client';

if (isInMod()) {
  clientStore.subscribe(() => {
    const c = clientStore.get();
    document.querySelector('#hp').textContent = `${c.health} / ${c.maxHealth}`;
  });
}
```

Every store has the same three members:

| Member | Purpose |
|---|---|
| `subscribe(listener)` | Registers a no-argument listener; returns the unsubscribe function. |
| `get()` | The current value, or `null` before the mod has sent anything. |
| `getServerSnapshot()` | Always `null` — there is no mod during server rendering. |

## React

```tsx
import { useWebGUIClient, useWebGUIDeath, useRespawn } from '@webgui/client/react';

function DeathScreen() {
  const death = useWebGUIDeath();
  const respawn = useRespawn();
  if (!death) return null;

  return (
    <div>
      <h1>You died</h1>
      <p>{death.deathMessage}</p>
      {death.canRespawn && <button onClick={respawn}>Respawn</button>}
    </div>
  );
}
```

## Vue

```vue
<script setup lang="ts">
import { useWebGUIDeath, respawn } from '@webgui/client/vue';
const death = useWebGUIDeath();
</script>

<template>
  <div v-if="death">
    <h1>You died</h1>
    <p>{{ death.deathMessage }}</p>
    <button v-if="death.canRespawn" @click="respawn">Respawn</button>
  </div>
</template>
```

## Svelte

```svelte
<script lang="ts">
  import { webguiDeath, respawn } from '@webgui/client/svelte';
</script>

{#if $webguiDeath}
  <h1>You died</h1>
  <p>{$webguiDeath.deathMessage}</p>
  {#if $webguiDeath.canRespawn}
    <button on:click={respawn}>Respawn</button>
  {/if}
{/if}
```

## API

### State

| Core | React | Vue | Svelte |
|---|---|---|---|
| `clientStore` | `useWebGUIClient()` | `useWebGUIClient()` | `webguiClient` |
| `entityStore` | `useWebGUIEntity()` | `useWebGUIEntity()` | `webguiEntity` |
| `blockStore` | `useWebGUIBlock()` | `useWebGUIBlock()` | `webguiBlock` |
| `itemStore` | `useWebGUIItem()` | `useWebGUIItem()` | `webguiItem` |
| `deathStore` | `useWebGUIDeath()` | `useWebGUIDeath()` | `webguiDeath` |
| `selectorStore(fn)` | `useWebGUISelector(fn)` | `useWebGUISelector(fn)` | `webguiSelector(fn)` |

Use a selector when a component needs one field. The mod pushes client updates several
times a second, so a component reading only `health` should not re-render every time the
player walks.

### What opened the page

A server can bind a page to an entity, a block or an item. The store for the one the
player used holds it; the other two are null, and all three are null for a page opened by
command.

| Store | Value |
|---|---|
| `entityStore` | `{ uuid, type, name, pos }` — the entity the player right-clicked |
| `blockStore` | `{ id, pos, dimension }` — e.g. `minecraft:lectern` at whole block coordinates. WebGUI 2.9.0+ |
| `itemStore` | `{ id, name, count }` — e.g. `minecraft:compass` and the name on its tooltip. WebGUI 2.9.0+ |

```tsx
import { useWebGUIBlock } from '@webgui/client/react';

function Lectern() {
  const block = useWebGUIBlock();
  if (!block) return null;
  const { x, y, z } = block.pos;
  return <p>Lectern at {x} {y} {z}</p>;
}
```

Against an older mod `blockStore` and `itemStore` stay null.

### Actions

`postToGame`, `closeGui`, `runCommand`, `respawn` — plain functions in every entry point.
React also exports `usePostToGame`, `useCloseGui`, `useRunCommand` and `useRespawn`, which
return the same functions with stable identity for dependency arrays.

All four are no-ops outside the mod, so a page can run in a normal browser tab without
guards at every call site.

### Helpers

| Core | React | Vue | Svelte |
|---|---|---|---|
| `isInMod()` | — | — | — |
| `isReady(value)` | — | — | — |
| `getToken(param?)` | `useWebGUIToken(param?)` | `useWebGUIToken(param?)` | `webguiToken(param?)` |
| `onWebGUIEvent(name, fn)` | `useWebGUIEvent(name, fn)` | `useWebGUIEvent(name, fn)` | `onWebGUIEvent(name, fn)` |

### Hotkeys

The HUD page never has focus, so it cannot hear the keyboard by itself. It can ask the game
to report a key instead: each press then fires `webgui:hotkey` and each release
`webgui:hotkeyup`, with `{ id }`, while no game screen is open. WebGUI 2.9.0+.

The core has three functions, in every entry point:

| Function | Purpose |
|---|---|
| `registerHotkey({ id, key, description? })` | Asks for the key; resolves `true` once it is bound, `false` when it is not. Never rejects. |
| `unregisterHotkey(id)` | Gives the key back. |
| `onHotkey(id, onPress, onRelease?)` | Listens for the key registered under `id`; returns the unsubscribe function. |

Each framework binds one key to a component's lifetime:

| React | Vue | Svelte |
|---|---|---|
| `useHotkey(id, key, onPress, options?)` → `boolean` | `useHotkey(id, key, onPress, options?)` → `Ref<boolean>` | `webguiHotkey(id, key, onPress, options?)` → `Readable<boolean>` |

`options` is `{ description?, onRelease? }`. The bindings register the key when the
component mounts, register it again when `id` or `key` change (Vue takes refs or getters
for them), and unregister it when the component goes away. Their value says whether the
key is bound: false until the game confirms it.

The game refuses a key — `registerHotkey` resolves false — when the key name is unknown,
when the key is already bound to one of the game's own controls, when the player has
switched page hotkeys off, and on any page but the HUD. It also resolves false outside the
mod and against an older one, where the bindings do nothing at all. Registrations end when
the HUD page closes, navigates or reloads, and when the player leaves the server.

Key names are case-insensitive: a letter (`"J"`), a digit (`"7"`), `"F1"`–`"F25"`, `"Tab"`,
`"Space"`, `"Enter"`, `"Backspace"`, `"Insert"`, `"Delete"`, `"Home"`, `"End"`,
`"PageUp"`, `"PageDown"`, `"ArrowUp"`, `"ArrowDown"`, `"ArrowLeft"`, `"ArrowRight"`, and
the `KeyboardEvent.code` spellings `"KeyJ"`, `"Digit7"` and `"Numpad0"`–`"Numpad9"`.

```tsx
import { useState } from 'react';
import { useHotkey } from '@webgui/client/react';

function Minimap() {
  const [big, setBig] = useState(false);
  const bound = useHotkey('minimap', 'M', () => setBig((b) => !b), {
    description: 'Enlarge the minimap',
  });
  return (
    <div className={big ? 'map big' : 'map'}>
      {bound && <small>M to enlarge</small>}
    </div>
  );
}
```

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { useHotkey } from '@webgui/client/vue';

const talking = ref(false);
useHotkey('talk', 'V', () => (talking.value = true), {
  description: 'Push to talk',
  onRelease: () => (talking.value = false),
});
</script>
```

```svelte
<script lang="ts">
  import { webguiHotkey } from '@webgui/client/svelte';
  let big = false;
  // Bound while the component subscribes to it with `$`.
  const minimapKey = webguiHotkey('minimap', 'M', () => (big = !big));
</script>

{#if $minimapKey}<small>M to enlarge</small>{/if}
```

The Svelte store registers the key with its first subscriber and unregisters it when the
last one leaves, so it has to be read with `$` somewhere in the component. Build it in a
reactive statement (`$: minimapKey = webguiHotkey(id, key, ...)`) to register again when
`id` or `key` change.

```js
import { registerHotkey, onHotkey } from '@webgui/client';

if (await registerHotkey({ id: 'map', key: 'M', description: 'Open the map' })) {
  onHotkey('map', () => toggleMap());
}
```

## Server plugins

With WebGUI's Paper plugin 2.10.0+, a page can ask the plugins the server runs for what it needs,
without a backend of its own. Every function returns a promise; a failure rejects with a
`WebGUIRequestError` whose `code` is the server's reason (`insufficient_funds`,
`server_not_allowed`, ...), `no_answer` when the server does not answer in 5 seconds, or
`not_in_mod` outside the game. Details and server settings:
[Plugin integrations](https://webgui.space/guide/integrations).

| Plugin | Functions |
|---|---|
| Vault | `getBalance()`, `getProducts()`, `buy(productId)`, `onBalanceChange(fn)` |
| LuckPerms (Paper, Fabric, NeoForge) | `hasPermissions(list)`, `hasPermission(name)`, `getRank()`, `onPermissionsChange(fn)` |
| Velocity, BungeeCord | `getServers()`, `connect(server)` |
| AuthMe | `getAuthStatus()`, `login(password)`, `register(password, email?)` |
| Quests, BetonQuest | `getQuests({ completed? })`, `onQuestsChange(fn)` |

`request(channel, payload, timeoutMs?)` is the request they are built on, for a channel of your
own.

Values that change have live versions that load now and again when the server says so, each
`{ data, error, loading }`:

| Core | React | Vue | Svelte |
|---|---|---|---|
| `watchBalance(fn)` | `useBalance()` | `useBalance()` | `webguiBalance` |
| `watchRank(fn)` | `useRank()` | `useRank()` | `webguiRank` |
| `watchPermissions(list, fn)` | `usePermissions(list)`, `usePermission(name)` | `usePermissions(list)`, `usePermission(name)` | `webguiPermissions(list)` |
| `watchQuests(fn, { completed? })` | `useQuests({ completed? })` | `useQuests({ completed? })` | `webguiQuests({ completed? })` |

```tsx
import { buy, useBalance } from '@webgui/client/react';

function Shop() {
  const { data } = useBalance();
  return (
    <>
      <p>Balance: {data?.formatted ?? '…'}</p>
      <button onClick={() => buy('vip_kit').catch((e) => alert(e.code))}>VIP kit</button>
    </>
  );
}
```

## Events that fire before your code runs

The mod sends `webgui:death` once, immediately after the document loads, and sets
`window.webgui.client` / `.entity` / `.block` / `.item` / `.death` before that. Every store reads those
snapshots at import time, so a component that mounts a tick late still sees the value —
a bare `addEventListener` in a component would miss it.

## Migrating

The hook and store names are unchanged, so the import path is usually the only edit:

```diff
- import { useWebGUIClient } from '@webgui/react'
+ import { useWebGUIClient } from '@webgui/client/react'
```

```diff
- import { webguiClient } from '@webgui/svelte'
+ import { webguiClient } from '@webgui/client/svelte'
```

One rename: Svelte's `onWebGUIEvent` and `webguiToken` now also exist under those names in
the core, and the React/Vue entries expose them as `useWebGUIEvent` / `useWebGUIToken` as
before.

## License

MIT
