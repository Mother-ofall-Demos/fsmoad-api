import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import { describe, expect, test } from 'vitest';

import { createDatabaseConfigurationFixture } from '../../../../test/helpers/fixtures/integration/database-configuration.helper.ts';
import { buildApp } from '../../../build-app.ts';

describe('data.database.integrations.config', () => {
    const execute = promisify(execFile);
    const cliConfigUrl = new URL('data.database.integrations.config.ts', import.meta.url).href;

    test('production application construction fails before serving when the password is absent', () => {
        // ARRANGE
        const environment = {
            env: false,
            dotenv: false,
            data: { NODE_ENV: 'production', ADMIN_AUTH_TOKEN: 'generated-token-fixture' },
        };
        // ACT
        const actual = () =>
            buildApp(
                { logger: false },
                {
                    environment,
                }
            );

        // ASSERT
        expect(actual).toThrow('POSTGRES_PASSWORD');
    });

    test.for([
        { name: 'development defaults', mode: 'development', expected: 'change-me' },
        { name: 'test defaults', mode: 'test', expected: 'change-me' },
        { name: 'missing production password', mode: 'production', expected: null },
        { name: 'blank production password', mode: 'production', password: ' \t ', expected: null },
        {
            name: 'default production password',
            mode: 'production',
            password: 'change-me',
            expected: null,
        },
        {
            name: 'explicit production password',
            mode: 'production',
            password: '  explicit-test-password  ',
            expected: '  explicit-test-password  ',
        },
        {
            name: 'production password from dotenv',
            mode: 'production',
            dotenv: 'POSTGRES_PASSWORD=explicit-file-password\n',
            expected: 'explicit-file-password',
        },
    ])('Sequelize CLI configuration enforces $name', async (fixture, context) => {
        // ARRANGE
        const { directory, environment } = await createDatabaseConfigurationFixture(
            context,
            fixture
        );
        // ACT
        const operation = execute(
            process.execPath,
            [
                '--input-type=module',
                '--eval',
                `
                import assert from 'node:assert/strict';
                const { default: config } = await import(${JSON.stringify(cliConfigUrl)});
                assert.equal(config.password, ${JSON.stringify(fixture.expected)});
            `,
            ],
            { cwd: directory, env: environment }
        );
        // ASSERT
        await (fixture.expected === null
            ? expect(operation).rejects.toMatchObject({
                  stderr: expect.stringContaining('POSTGRES_PASSWORD'),
              })
            : expect(operation).resolves.toMatchObject({ stderr: '' }));
    });
});
