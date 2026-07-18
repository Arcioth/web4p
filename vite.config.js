import { defineConfig } from 'vitest/config';

// Shared by `vite build` (APK bundle → dist/) and `vitest` (tests).
// base:'./' → relative asset URLs, works under Capacitor's localhost server.
export default defineConfig({
  base: './',
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.js'],
    include: ['tests/**/*.test.js'],
  },
});
