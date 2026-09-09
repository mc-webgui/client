import { defineConfig } from 'tsup';

export default defineConfig({
  entry: [
    'src/index.ts',
    'src/react/index.ts',
    'src/vue/index.ts',
    'src/svelte/index.ts',
  ],
  format: ['esm', 'cjs'],
  dts: true,
  // The four entry points share the core modules, and the stores hold state: bundling
  // them separately would give a page that imports both the core and the React entry two
  // independent copies, each listening and each holding a different value.
  splitting: true,
  sourcemap: true,
  clean: true,
  external: ['react', 'vue', 'svelte', 'svelte/store'],
  treeshake: true,
});
