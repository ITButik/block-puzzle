import { defineConfig } from 'vite';

// Version text shown on the Home screen, e.g. "Build 12 · 2026-12-13".
const build = process.env.BUILD_NUMBER;
const date = process.env.BUILD_DATE ?? new Date().toISOString().slice(0, 10);
const release = process.env.APP_VERSION_NAME; // set only by the Play Store release build
const version = release ? `Version ${release}` : build ? `Build ${build} · ${date}` : `Dev build · ${date}`;

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: { target: 'es2019', assetsInlineLimit: 0 },
});
