import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { describe, expect, test } from 'vitest';

const execute = promisify(execFile);

describe('Fastify logger configuration', () => {
    test.for([
        ['test', 'silent'],
        ['test', 'error'],
        ['production', 'error'],
        ['development', 'error'],
    ])(
        'writes and flushes file logs on process exit with %s/%s console settings',
        async ([mode, level], { onTestFinished }) => {
            // ARRANGE
            const directory = await mkdtemp(path.join(tmpdir(), 'fsmoad-api-fastify-logs-'));
            onTestFinished(() => rm(directory, { recursive: true, force: true }));
            const code = `
                import Fastify from 'fastify';
                import { ServerConfig } from './src/config/server.config.ts';
                const config = new ServerConfig(${JSON.stringify({
                    NODE_ENV: mode,
                    LOG_LEVEL: level,
                    LOG_DIRECTORY: directory,
                })});
                const app = Fastify(config.toFastifyOptions());
                app.get('/ok', async () => ({ ok: true }));
                await app.inject('/ok?token=private-query');
                app.log.child({ category: 'storage' }).info({ operation: 'write' }, 'write completed');
                await app.close();
                app.log.error({ err: new Error('test failure') }, 'server error');
            `;
            const { stdout } = await execute(
                process.execPath,
                ['--input-type=module', '-e', code],
                {
                    cwd: fileURLToPath(new URL('../../', import.meta.url)),
                }
            );
            const access = await readFile(path.join(directory, 'access.log'), 'utf8');
            // ACT
            const records = access
                .trim()
                .split('\n')
                .map((line) => JSON.parse(line));
            // ASSERT
            expect(records).toHaveLength(2);
            expect(records[1]).toMatchObject({
                msg: 'request completed',
                req: { method: 'GET', url: '/ok' },
                res: { statusCode: 200 },
                responseTime: expect.any(Number),
            });
            expect(access).not.toContain('private-query');
            expect(await readFile(path.join(directory, 'storage/info.log'), 'utf8')).toContain(
                'write completed'
            );
            expect(await readFile(path.join(directory, 'errors.log'), 'utf8')).toContain(
                'test failure'
            );
            expect(await readFile(path.join(directory, 'storage/warn.log'), 'utf8')).toBe('');
            expect(await readFile(path.join(directory, 'storage/errors.log'), 'utf8')).toBe('');
            if (level === 'silent') expect(stdout).toBe('');
            else expect(stdout).toContain('server error');
        }
    );
});
