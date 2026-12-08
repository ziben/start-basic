import { normalizePath } from 'vite'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import { fileURLToPath } from 'node:url'
import Inspect from 'vite-plugin-inspect'
import { defineConfig } from 'vitest/config'
import { loadLocalEnv } from './src/infrastructure/env/load-local-env'

const SRC_DIR = `${normalizePath(fileURLToPath(new URL('./src', import.meta.url)))}/`
const JSDOM_TS_TESTS = [
  'src/shared/utils/performance.test.ts',
  'src/shared/hooks/use-table-url-state.test.ts',
  'src/shared/hooks/use-translation.test.ts',
]

export default defineConfig(({ command }) => {
  if (command === 'serve' && !process.env.VITEST) {
    loadLocalEnv()
  }

  return {
  server: {
    allowedHosts: true,
  },
  plugins: [
    // 仅开发环境启用：生产构建会拖慢速度并暴露模块图谱
    ...(command === 'serve' ? [Inspect()] : []),
    tailwindcss(),
    tanstackStart(),
    viteReact(),
  ],
  define: {
    'process.env.PRISMA_SKIP_POSTINSTALL_GENERATE': JSON.stringify('true'),
  },
  resolve: {
    tsconfigPaths: true,
    alias: [
      {
        find: /^@\//,
        replacement: SRC_DIR,
      },
      {
        find: /^~\//,
        replacement: SRC_DIR,
      },
    ],
    dedupe: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
  },
  ssr: {
    noExternal: ['@tanstack/react-router'],
    external: ['@prisma/client', '.prisma/client', '@prisma/adapter-pg'],
  },
  optimizeDeps: {
    exclude: ['@prisma/client', '.prisma/client', '@prisma/adapter-pg'],
  },
  environments: {
    client: {
      build: {
        rolldownOptions: {
          output: {
            codeSplitting: {
              groups: [
                { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 30 },
                {
                  name: 'vendor-tanstack',
                  test: /node_modules[\\/]@tanstack[\\/](react-router|router-core|react-query|query-core|react-table|table-core|react-virtual|virtual-core|react-router-ssr-query|router-ssr-query-core|history|store)[\\/]/,
                  priority: 25,
                },
                { name: 'vendor-recharts', test: /node_modules[\\/](recharts|d3-.*)[\\/]/, priority: 20 },
                {
                  name: 'vendor-overlays',
                  test: /node_modules[\\/](cmdk|vaul)[\\/]/,
                  priority: 18,
                },
                {
                  name: 'vendor-ui',
                  test: /node_modules[\\/](radix-ui|@radix-ui|lucide-react|sonner)[\\/]/,
                  priority: 15,
                },
                {
                  name: 'vendor-data',
                  test: /node_modules[\\/](zod|i18next|react-i18next|i18next-.*|seroval|seroval-plugins|date-fns|better-auth)[\\/]/,
                  priority: 10,
                },
              ],
            },
          },
        },
      },
    },
  },
  build: {
    chunkSizeWarningLimit: 500,
    rolldownOptions: {
      checks: {
        // TanStack Start serverFn handlers dynamically import src/shared/lib/db.ts to isolate Prisma from client bundles.
        ineffectiveDynamicImport: false,
      },
      external: (id) => {
        // 只排除 Prisma 引擎和 adapter，不排除生成的 client
        if (id.includes('@prisma/client') || id.includes('.prisma/client') || id.includes('@prisma/adapter-pg')) {
          return true
        }
        return false
      },
    },
  },
  test: {
    setupFiles: ['./src/test/setup.ts'],
    globals: true,
    server: {
      deps: {
        inline: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
      },
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['**/*.test.ts'],
          exclude: ['**/node_modules/**', '**/dist/**', ...JSDOM_TS_TESTS],
        },
      },
      {
        extends: true,
        test: {
          name: 'jsdom',
          environment: 'jsdom',
          include: ['**/*.test.tsx', ...JSDOM_TS_TESTS],
          exclude: ['**/node_modules/**', '**/dist/**'],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      reportsDirectory: './coverage',
    },
  },
  }
})
