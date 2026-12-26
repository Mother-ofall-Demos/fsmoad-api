import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

import { describe, expect, test } from 'vitest';

import { createDatabaseGeneratorFixture } from '../test/helpers/tooling/database-generator.helper.ts';

describe('generate-database-file', () => {
    const execute = promisify(execFile);

    // Run the documented commands with the real generator/options, without creating application migrations.
    test.for([
        {
            script: 'db:migration:generate',
            kind: 'migration',
            directory: 'migrations',
            name: 'create-files',
        },
        { script: 'db:seed:generate', kind: 'seeder', directory: 'seeders', name: 'initial-files' },
    ])(
        '$script generates a TypeScript template that passes the complete ESLint policy',
        async (fixture, context) => {
            // ARRANGE
            const { directory, projectRoot, linter } = await createDatabaseGeneratorFixture(
                context,
                fixture.script
            );
            // ACT
            const { stdout } = await execute('npm', ['run', fixture.script, '--', fixture.name], {
                cwd: directory,
                env: { ...process.env, npm_config_cache: path.join(directory, 'npm-cache') },
            });
            const prefix = `Created ${fixture.kind}: `;
            const created = stdout.split('\n').find((line) => line.startsWith(prefix));
            if (!created) throw new Error('Generator did not report the created file');
            const filename = created.slice(prefix.length).trim();
            const source = await readFile(path.join(directory, filename), 'utf8');

            // Lint at its actual project destination, including package, type, and style rules, not just architecture rules.
            const [result] = await linter.lintText(source, {
                filePath: path.join(projectRoot, filename),
            });
            // ASSERT
            expect(result?.messages).toEqual([]);
            expect(path.dirname(filename)).toBe(
                path.join('src', 'infrastructure', 'db', fixture.directory)
            );
            expect(path.basename(filename)).toMatch(
                new RegExp(String.raw`^\d{14}-${fixture.name}\.ts$`)
            );
            expect(source).toContain("import type { QueryInterface } from 'sequelize';");
        }
    );
});
