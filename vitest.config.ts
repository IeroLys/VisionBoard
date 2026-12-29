/// <reference types="vitest" />
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'happy-dom',
    globals: true,
    setupFiles: ['./test/setup.ts'],
    include: ['**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    exclude: ['**/node_modules/**', '**/.next/**', '**/e2e/**', '**/dist/**'],
    
    coverage: {
  provider: 'v8',
  reporter: ['text', 'json', 'html'],
  include: [
    'components/**/*.{ts,tsx}', 
    'hooks/**/*.{ts,tsx}',
    'lib/format.ts',
    'lib/actions/canvases.ts',
    'lib/actions/projects.ts',
    'lib/actions/result.ts',
    'lib/actions/tasks.ts',
  ],
  exclude: [
    'components/ui/**',
    'components/theme-provider.tsx',
    'lib/server/**',              // ← оставили (там только проверка ролей, можно покрыть потом)
    'lib/auth.ts',
    'lib/auth-client.ts',
    'lib/utils.ts',
  ],
},
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
    },
  },
});