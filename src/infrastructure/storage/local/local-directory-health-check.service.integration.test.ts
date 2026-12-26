import { mkdir, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { describe, expect, test } from 'vitest';

import { createTemporaryDirectory } from '../../../../test/helpers/filesystem/temporary-directory.helper.ts';
import { useIntegrationFixture } from '../../../../test/helpers/shared/integration-fixture.helper.ts';
import { LocalDirectoryHealthCheckService } from './local-directory-health-check.service.ts';

describe('LocalDirectoryHealthCheckService filesystem availability', () => {
    const integrationFixture = useIntegrationFixture(async (context) => ({
        storagePath: await createTemporaryDirectory(context, 'fsmoad-api-health-'),
    }));

    test('checks existing storage without modifying payloads or creating probe files', async () => {
        // ARRANGE
        const { storagePath } = integrationFixture();
        const directoryPath = path.join(storagePath, 'objects');
        await mkdir(directoryPath);
        const payloadPath = path.join(directoryPath, 'payload');
        await writeFile(payloadPath, 'Stored bytes');
        const service = new LocalDirectoryHealthCheckService({ directoryPath });

        // ACT
        const actual = service.check();

        // ASSERT
        await expect(actual).resolves.toBeUndefined();

        expect(await readdir(directoryPath)).toEqual(['payload']);
        expect(await readFile(payloadPath, 'utf8')).toBe('Stored bytes');
    });

    test('allows a fresh installation without creating the lazily initialized directories', async () => {
        // ARRANGE
        const { storagePath } = integrationFixture();
        const service = new LocalDirectoryHealthCheckService({
            directoryPath: path.join(storagePath, 'new-storage', 'staging'),
        });

        // ACT
        const actual = service.check();

        // ASSERT
        await expect(actual).resolves.toBeUndefined();

        expect(await readdir(storagePath)).toEqual([]);
    });

    test('detects an invalid partition and its recovery on subsequent checks', async () => {
        // ARRANGE
        const { storagePath } = integrationFixture();
        const directoryPath = path.join(storagePath, 'staging');
        await writeFile(directoryPath, 'Invalid partition');
        const service = new LocalDirectoryHealthCheckService({ directoryPath });

        // ACT
        const actual = service.check();

        // ASSERT
        await expect(actual).rejects.toThrow('Storage path must be a directory');

        await rm(directoryPath);
        await mkdir(directoryPath);
        await expect(service.check()).resolves.toBeUndefined();
    });

    test('rejects a symbolic link used as a storage partition', async () => {
        // ARRANGE
        const { storagePath } = integrationFixture();
        const directoryPath = path.join(storagePath, 'objects');
        await symlink(storagePath, directoryPath);

        // ACT
        const actual = new LocalDirectoryHealthCheckService({ directoryPath }).check();

        // ASSERT
        await expect(actual).rejects.toThrow('Storage path must be a directory');
    });
});
