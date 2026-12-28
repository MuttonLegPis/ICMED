import path from 'node:path'
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

export default defineConfig(async () => ({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        bindings: {
          TEST_MIGRATIONS: await readD1Migrations(path.join(import.meta.dirname, 'migrations')),
          // Test-only value. The deployed secret is set with `wrangler secret put`.
          JWT_SECRET: 'test-only-jwt-secret-0123456789abcdef',
        },
      },
    }),
  ],
  test: { setupFiles: ['./test/apply-migrations.ts'] },
}))
