import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { describe, expect, test } from 'vitest';

import { useArchitectureIntegrationFixture } from '../../test/helpers/tooling/architecture.helper.ts';

describe('architecture import restrictions', () => {
    const integrationFixture = useArchitectureIntegrationFixture();

    test.for([
        [
            'domain/check.ts',
            "import type { Port } from '../application/service.ts';",
            'import/no-restricted-paths',
        ],
        ['domain/check.ts', "export * from '../config/options.ts';", 'import/no-restricted-paths'],
        [
            'domain/check.ts',
            "import { value } from 'unapproved-validation';",
            'import/no-restricted-paths',
        ],
        ['domain/check.ts', "export * from '../api/route.ts';", 'import/no-restricted-paths'],
        ['domain/check.ts', "import { Readable } from 'node:stream';", 'no-restricted-imports'],
        ['domain/check.ts', "import type { Port } from 'fastify';", 'no-restricted-imports'],
        [
            'domain/check.ts',
            "import { readFile } from 'node:fs/promises';",
            'no-restricted-imports',
        ],
        ['domain/check.ts', "import('node:fs/promises');", 'no-restricted-syntax'],
        [
            'application/check.ts',
            "import { value } from '../api/route.ts';",
            'import/no-restricted-paths',
        ],
        [
            'application/check.ts',
            "export type { Port } from '../bootstrap/compose.ts';",
            'import/no-restricted-paths',
        ],
        [
            'application/check.ts',
            "import { value } from '../config/options.ts';",
            'import/no-restricted-paths',
        ],
        [
            'application/check.ts',
            "import { value } from '@fixture/infrastructure/db/adapter.ts';",
            'import/no-restricted-paths',
        ],
        ['application/check.ts', "import type { Port } from 'sequelize';", 'no-restricted-imports'],
        [
            'application/check.ts',
            "import type { Port } from '../infrastructure/db/migrations/fixture.ts';",
            'import/no-restricted-paths',
        ],
        [
            'api/check.ts',
            "import type { Port } from '../infrastructure/db/seeders/fixture.ts';",
            'import/no-restricted-paths',
        ],
        ['application/check.ts', "import('pg');", 'no-restricted-syntax'],
        [
            'api/check.ts',
            "import('../infrastructure/db/adapter.ts');",
            'import/no-restricted-paths',
        ],
        [
            'api/check.ts',
            "export * from '../infrastructure/storage/local/engine.ts';",
            'import/no-restricted-paths',
        ],
        ['api/check.ts', "import { readFile } from 'node:fs/promises';", 'no-restricted-imports'],
        ['api/check.ts', "import path from 'path/posix';", 'no-restricted-imports'],
        ['api/check.ts', "import('node:fs/promises');", 'no-restricted-syntax'],
        ['api/check.ts', "import '@fastify/static';", 'no-restricted-imports'],
        [
            'workers/check.ts',
            "import { value } from '../infrastructure/storage/local/engine.ts';",
            'import/no-restricted-paths',
        ],
        ['workers/check.ts', "import type { Port } from 'fastify';", 'no-restricted-imports'],
        ['workers/check.ts', "import('fs');", 'no-restricted-syntax'],
        [
            'infrastructure/storage/local/check.ts',
            "import { value } from '../../db/adapter.ts';",
            'import/no-restricted-paths',
        ],
        [
            'infrastructure/storage/local/check.ts',
            "import { value } from '../../../application/service.ts';",
            'import/no-restricted-paths',
        ],
        [
            'infrastructure/storage/local/check.ts',
            "import type { Port } from 'pg';",
            'no-restricted-imports',
        ],
        ['infrastructure/storage/local/check.ts', "import('fastify');", 'no-restricted-syntax'],
        ['infrastructure/storage/local/check.ts', "import('node:sqlite');", 'no-restricted-syntax'],
        [
            'infrastructure/db/check.ts',
            "import { value } from '../storage/local/engine.ts';",
            'import/no-restricted-paths',
        ],
        [
            'infrastructure/db/check.ts',
            "import { value } from '../../workers/job.ts';",
            'import/no-restricted-paths',
        ],
        [
            'infrastructure/db/check.ts',
            "import type { Port } from 'fastify';",
            'no-restricted-imports',
        ],
        [
            'infrastructure/runtime/check.ts',
            "import { value } from '../../application/service.ts';",
            'import/no-restricted-paths',
        ],
        ['infrastructure/runtime/check.ts', "import { value } from 'pg';", 'no-restricted-imports'],
        [
            'infrastructure/runtime/check.ts',
            "import type { Port } from 'pg';",
            'no-restricted-imports',
        ],
        [
            'infrastructure/runtime/check.ts',
            "import type { Port } from 'sequelize';",
            'no-restricted-imports',
        ],
        ['infrastructure/runtime/check.ts', "import('pg');", 'no-restricted-syntax'],
        [
            'infrastructure/telemetry/check.ts',
            "import { value } from '../../application/service.ts';",
            'import/no-restricted-paths',
        ],
        [
            'config/check.ts',
            "import { value } from '../application/service.ts';",
            'import/no-restricted-paths',
        ],
        [
            'cli/check.ts',
            "import { value } from '../application/service.ts';",
            'import/no-restricted-paths',
        ],
        ['cli/check.ts', "import { value } from 'pg';", 'no-restricted-imports'],
        [
            'plugins/check.ts',
            "import { value } from '../infrastructure/db/adapter.ts';",
            'import/no-restricted-paths',
        ],
        [
            'routes/check.ts',
            "import { value } from '../infrastructure/db/adapter.ts';",
            'import/no-restricted-paths',
        ],
        [
            'application/check.ts',
            'export const environment = process.env;',
            'no-restricted-properties',
        ],
        [
            'api/check.ts',
            "import { env as settings } from 'node:process';",
            'no-restricted-imports',
        ],
        ['api/check.ts', "import('../application/' + name);", 'no-restricted-syntax'],
        [
            'application/check.ts',
            "export type Hidden = import('../infrastructure/db/adapter.ts').Port;",
            'no-restricted-syntax',
        ],
        [
            'application/check.cjs',
            "const storage = require('../infrastructure/storage/local/engine.ts');",
            'no-restricted-syntax',
        ],
        ['application/check.ts', "import './missing.ts';", 'import/no-unresolved'],
        [
            'check.ts',
            "export { value } from './infrastructure/db/adapter.ts';",
            'import/no-restricted-paths',
        ],
        ['application/check.ts', "import './check.ts';", 'import/no-self-import'],
    ])('rejects forbidden import in %s: %s', async ([filename, code, rule]) => {
        // ARRANGE
        const { lintFixture } = integrationFixture();
        // ACT
        const messages = await lintFixture(`src/${filename}`, code ?? '');
        // ASSERT
        expect(messages.map(({ ruleId }) => ruleId)).toContain(rule);
    });

    const streamSpecifiers = [
        'stream',
        'stream/promises',
        'stream/consumers',
        'stream/web',
    ].flatMap((specifier) => [specifier, `node:${specifier}`]);

    test.for(streamSpecifiers)(
        'rejects domain runtime stream dependencies (%s)',
        async (specifier) => {
            // ARRANGE
            const { lintFixture } = integrationFixture();
            // ACT
            for (const [code, rule] of [
                [`import * as stream from '${specifier}';`, 'no-restricted-imports'],
                [`import '${specifier}';`, 'no-restricted-imports'],
                [`export * from '${specifier}';`, 'no-restricted-imports'],
                [`import('${specifier}');`, 'no-restricted-syntax'],
            ]) {
                const messages = await lintFixture('src/domain/check.ts', code ?? '');
                // ASSERT
                expect(messages.map(({ ruleId }) => ruleId)).toContain(rule);
            }
        }
    );

    test.for(streamSpecifiers)(
        'allows domain type-only stream dependencies (%s)',
        async (specifier) => {
            // ARRANGE
            const { lintFixture } = integrationFixture();
            // ACT
            for (const code of [
                `import type * as Stream from '${specifier}';\nexport type Contract = typeof Stream;`,
                `export type * from '${specifier}';`,
            ]) {
                // ASSERT
                expect(await lintFixture('src/domain/check.ts', code)).toEqual([]);
            }
        }
    );

    test.for([
        ['domain/check.ts', "export { value } from 'zod';"],
        ['domain/check.ts', "export type { Port } from 'zod';"],
        ['domain/check.ts', "import { randomBytes } from 'node:crypto';"],
        ['domain/check.ts', "import { randomUUID } from 'crypto';"],
        ['domain/check.ts', "import('node:crypto');"],
        [
            'application/check.ts',
            "import type { Port } from '../domain/schemas/contract.ts';\nexport type ExampleDTO = Port;",
        ],
        ['api/check.ts', "export { value } from '../domain/schemas/contract.ts';"],
        [
            'domain/check.ts',
            "import type { Readable } from 'node:stream';\nexport type Input = Readable;",
        ],
        [
            'domain/check.ts',
            "import { type Readable } from 'node:stream';\nexport type Input = Readable;",
        ],
        ['domain/check.ts', "export type { Readable } from 'node:stream';"],
        ['domain/check.ts', "export type { Port } from '@fixture/domain/model.ts';"],
        ['application/check.ts', "export type { Port } from '../domain/model.ts';"],
        [
            'api/check.ts',
            "import type { Port } from 'fastify';\nexport { value } from '../application/service.ts';",
        ],
        ['workers/check.ts', "export { value } from '../application/service.ts';"],
        [
            'infrastructure/storage/local/check.ts',
            "import { readFile } from 'node:fs/promises';\nexport type { Port } from '../../../domain/model.ts';",
        ],
        [
            'infrastructure/db/check.ts',
            "import { value } from 'pg';\nexport type { Port } from '../../domain/model.ts';",
        ],
        [
            'infrastructure/runtime/check.ts',
            "export type { WriterGuard } from '../../domain/ports/writer-guard.ts';",
        ],
        [
            'bootstrap/check.ts',
            "import { env } from 'node:process';\nexport { value } from '../infrastructure/storage/local/engine.ts';",
        ],
        ['config/check.ts', 'export const environment = process.env;'],
        ['config/check.ts', "export { env } from 'node:process';"],
        ['cli/check.ts', "export { value } from '../bootstrap/compose.ts';"],
    ])('allows the intended boundary in %s: %s', async ([filename, code]) => {
        // ARRANGE
        const { lintFixture } = integrationFixture();
        // ACT
        const actual = await lintFixture(`src/${filename}`, code ?? '');

        // ASSERT
        expect(actual).toEqual([]);
    });

    test('rejects production runtime dependency cycles', async () => {
        // ARRANGE
        const { lintFixture, fixtureRoot } = integrationFixture();
        const code = await readFile(path.join(fixtureRoot, 'src/application/cycle-a.ts'), 'utf8');
        // ACT
        const messages = await lintFixture('src/application/cycle-a.ts', code);
        // ASSERT
        expect(messages.map(({ ruleId }) => ruleId)).toContain('import/no-cycle');
    });
});
