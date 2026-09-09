# Changelog

## 1.7.1 - 2026-09-09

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
