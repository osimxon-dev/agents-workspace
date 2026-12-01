import { defineConfig } from 'electron-vite';

// Defaults: src/main, src/preload, src/renderer -> out/. Without `"type": "module"` the
// preload is emitted as CommonJS, which a sandboxed preload requires.
export default defineConfig({ main: {}, preload: {}, renderer: {} });
