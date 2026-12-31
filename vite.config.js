import { defineConfig } from 'vite';

// Served from ash2aung.me/rat-race/
export default defineConfig({
  base: '/rat-race/',
  build: { target: 'es2022' },
  test: { include: ['test/**/*.test.js'] },
});
