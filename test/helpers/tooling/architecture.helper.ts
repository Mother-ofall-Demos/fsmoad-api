import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { ESLint, type Linter } from 'eslint';
import { afterAll, beforeAll, expect } from 'vitest';

import { createTemporaryDirectoryResource } from '../filesystem/temporary-directory.helper.ts';

export function useArchitectureIntegrationFixture() {
    const projectRoot = path.resolve(import.meta.dirname, '../../..');
    const projectLinter = new ESLint({ cwd: projectRoot });
    let fixtureRoot: string;
    let close: (() => Promise<void>) | undefined;
    const architectureRules = new Set([
        'import/no-nodejs-modules',
        'import/no-restricted-paths',
        'import/no-cycle',
        'import/no-self-import',
        'import/no-unresolved',
        'no-restricted-imports',
        'no-restricted-syntax',
        'no-restricted-properties',
    ]);

    async function writeFixture(filename: string, code: string) {
        const target = path.join(fixtureRoot, filename);
        await mkdir(path.dirname(target), { recursive: true });
        await writeFile(target, code);
    }

    beforeAll(async () => {
        // Real resolved files catch alias/type/re-export bypasses without creating the future source layout.
        const directory = await createTemporaryDirectoryResource('fsmoad-api-architecture-', {
            canonical: true,
        });
        fixtureRoot = directory.directory;
        close = directory.close;
        await writeFixture(
            'package.json',
            JSON.stringify({ name: 'architecture-fixtures', type: 'module' })
        );
        const moduleCode = 'export const value = 1;\nexport type Port = { id: string };\n';
        for (const module of [
            'domain/model',
            'domain/schemas/contract',
            'application/service',
            'api/route',
            'workers/job',
            'infrastructure/db/adapter',
            'infrastructure/db/migrations/fixture',
            'infrastructure/db/seeders/fixture',
            'infrastructure/storage/local/engine',
            'infrastructure/runtime/guard',
            'infrastructure/telemetry/exporter',
            'config/options',
            'bootstrap/compose',
            'cli/command',
        ])
            await writeFixture(`src/${module}.ts`, moduleCode);
        // Runtime receives a domain-owned guard contract rather than owning the advisory-lock connection.
        await writeFixture(
            'src/domain/ports/writer-guard.ts',
            'export interface WriterGuard { readonly held: boolean; }\n'
        );
        for (const dependency of ['pg', 'sequelize', 'fastify', 'zod', 'unapproved-validation']) {
            await writeFixture(
                `node_modules/${dependency}/package.json`,
                JSON.stringify({ name: dependency, types: 'index.d.ts', main: 'index.js' })
            );
            await writeFixture(`node_modules/${dependency}/index.d.ts`, moduleCode);
            await writeFixture(`node_modules/${dependency}/index.js`, 'export const value = 1;\n');
        }
        await writeFixture(
            'tsconfig.json',
            JSON.stringify({
                compilerOptions: { baseUrl: '.', paths: { '@fixture/*': ['src/*'] } },
            })
        );
        await writeFixture(
            'src/application/cycle-a.ts',
            "import { b } from './cycle-b.ts';\nexport function a() { return b(); }\n"
        );
        await writeFixture(
            'src/application/cycle-b.ts',
            "import { a } from './cycle-a.ts';\nexport function b() { return a(); }\n"
        );
    });

    afterAll(async () => {
        await close?.();
    });

    async function lintFixture(filename: string, code: string) {
        // Use the actual merged configuration for each production location, not a copy of the policy.
        const config = (await projectLinter.calculateConfigForFile(
            path.join(projectRoot, filename)
        )) as Linter.Config;
        const pathRule = config.rules?.['import/no-restricted-paths'];
        if (!Array.isArray(pathRule) || typeof pathRule[1] !== 'object')
            throw new Error('Architecture path restrictions must be enabled');
        const linter = new ESLint({
            cwd: fixtureRoot,
            overrideConfigFile: true,
            overrideConfig: {
                languageOptions: config.languageOptions,
                linterOptions: config.linterOptions,
                plugins: config.plugins,
                files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
                settings: {
                    ...config.settings,
                    'import/resolver': {
                        typescript: { project: path.join(fixtureRoot, 'tsconfig.json') },
                    },
                },
                rules: {
                    ...config.rules,
                    'import/no-restricted-paths': [
                        'error',
                        { ...pathRule[1], basePath: fixtureRoot },
                    ],
                },
            },
        });
        await writeFixture(filename, code);
        const [result] = await linter.lintText(code, {
            filePath: path.join(fixtureRoot, filename),
        });
        expect(result?.fatalErrorCount).toBe(0);
        return (
            result?.messages.filter(({ ruleId }) => ruleId && architectureRules.has(ruleId)) ?? []
        );
    }

    return () => ({ fixtureRoot, lintFixture });
}
