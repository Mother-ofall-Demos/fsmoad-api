import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        coverage: {
            reportsDirectory: 'coverage/total',
            // Use Node's native coverage with terminal, browsable HTML, and CI-compatible reports.
            provider: 'v8',
            reporter: ['text', 'html', 'lcov'],
            // Include untested source files so the report reflects the entire application.
            include: ['src/**/*.ts'],
            // Route handlers, Fastify plugins, DI wiring, Sequelize models, and migration/seeding code are excluded.
            exclude: [
                '**/*.test.ts',
                '**/*.helper.ts',
                'src/config/**',
                'src/routes/**/*.route.ts',
                'src/routes/**/*.routes.ts',
                'src/routes/**/*.schema.ts',
                'src/api/shared/route-prefixes.ts',
                'src/bootstrap/di/register-*.di.ts',
                'src/plugins/**',
                'src/api/plugins/**',
                'src/infrastructure/db/models/**',
                'src/infrastructure/db/migrations/**',
                'src/infrastructure/db/seeders/**',
                'src/infrastructure/db/seed-data/**',
            ],
            thresholds: { 100: true, perFile: true },
        },
        // Cross-project database suites also share the PostgreSQL advisory-lock namespace.
        fileParallelism: false,
        // File-specific suites live beside their sources; HTTP suites keep their own directory.
        projects: [
            { name: 'api', include: ['test/api/**/*.api.test.ts'] },
            { name: 'unit', include: ['src/**/*.unit.test.ts', 'scripts/**/*.unit.test.ts'] },
            {
                name: 'integration',
                include: [
                    'src/**/*.integration.test.ts',
                    'scripts/**/*.integration.test.ts',
                    'test/integration/**/*.integration.test.ts',
                ],
            },
        ].map(({ name, include }) => ({
            test: {
                name,
                environment: 'node',
                include,
                clearMocks: true,
                fileParallelism: name === 'unit',
                testTimeout: 15_000,
                hookTimeout: 15_000,
                // Keep filesystem-loaded plugins in Vitest's module graph so shared Zod schemas keep one identity.
                server: { deps: { inline: ['@fastify/autoload'] } },
                // Fastify autoload imports .ts plugins directly on the supported Node 24 runtime.
                execArgv: ['--experimental-strip-types'],
            },
        })),
    },
});
