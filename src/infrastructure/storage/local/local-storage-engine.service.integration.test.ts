import { execFile } from 'node:child_process';
import { chmod, link, mkdir, readdir, readFile, stat, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { buffer as consumeBuffer } from 'node:stream/consumers';
import { finished } from 'node:stream/promises';
import { promisify } from 'node:util';

import { describe, expect, test } from 'vitest';

import { createTemporaryDirectory } from '../../../../test/helpers/filesystem/temporary-directory.helper.ts';
import { createLocalStorageIntegrationFixture } from '../../../../test/helpers/fixtures/integration/local-storage.helper.ts';
import { createTestAppFixture } from '../../../../test/helpers/http/app-fixture.helper.ts';
import { StorageGeneratorService } from '../../../application/services/storage/generator.service.ts';
import {
    STORAGE_ENGINE_MAX_READ_RANGE_SIZE_BYTES,
    STORAGE_ENGINE_READ_RANGE_HIGH_WATER_MARK,
} from '../../../domain/constants/storage-engine/handler.constants.ts';
import { MAX_BUFFER_UPLOAD_SIZE } from '../../../domain/constants/storage-engine/simple-file-upload.constants.ts';
import {
    StorageEngineByteRangeExceedsMaxSizeError,
    StorageEngineInvalidByteRangeError,
    StorageEngineObjectNotFoundError,
    StorageEngineReleasedUploadVerificationError,
    StorageEngineUploadPartsMissingError,
} from '../../../domain/errors/storage-engine.errors.ts';
import { LocalStorageEngineService } from './local-storage-engine.service.ts';

describe('LocalStorageEngineService integration', () => {
    const storageGeneratorService = new StorageGeneratorService();

    describe('readRange', () => {
        const uuid = '550e8400-e29b-41d4-a716-446655440000';
        const objectName = `${uuid}_018fe618-6036-7e30-832a-fc1f45d61d7d`;

        test.for([
            { partition: 'objects', name: objectName },
            { partition: 'staging', name: `${uuid}/upload-0000000001.part` },
        ] as const)(
            'streams inclusive binary ranges from $partition',
            async ({ partition, name }, { onTestFinished }) => {
                // ARRANGE
                const { service } = await createLocalStorageIntegrationFixture(
                    { onTestFinished },
                    'fsmoad-api-read-range-'
                );
                const content = Buffer.from([0x00, 0xff, 0x7f, 0x80, 0x01]);
                await service.write(content, name, partition);

                // ACT
                for (const [initialByte, lastByte] of [
                    [0n, 0n],
                    [1n, 3n],
                    [4n, 4n],
                    [0n, 4n],
                ] as const) {
                    const stream = await service.readRange(name, partition, {
                        initialByte,
                        lastByte,
                    });
                    await expect(consumeBuffer(stream)).resolves.toEqual(
                        content.subarray(Number(initialByte), Number(lastByte) + 1)
                    );
                }
                // ASSERT
                for (const initialByte of [0n, 5n]) {
                    const stream = await service.readRange(name, partition, {
                        initialByte,
                        lastByte: 5n,
                    });
                    await expect(consumeBuffer(stream)).rejects.toBeInstanceOf(
                        StorageEngineInvalidByteRangeError
                    );
                }
            }
        );

        test('streams exactly 5 MiB from a larger file and rejects larger ranges', async ({
            onTestFinished,
        }) => {
            // ARRANGE
            const { storagePath, service } = await createLocalStorageIntegrationFixture(
                { onTestFinished },
                'fsmoad-api-read-range-limit-'
            );
            const objectDirectory = path.join(storagePath, 'objects', '55', '0e');
            const content = Buffer.alloc(STORAGE_ENGINE_MAX_READ_RANGE_SIZE_BYTES + 8, 0xab);
            content[8] = 0xff;
            content[content.length - 1] = 0x7f;
            await mkdir(objectDirectory, { recursive: true });
            await writeFile(path.join(objectDirectory, objectName), content);

            // ACT
            const stream = await service.readRange(objectName, 'objects', {
                initialByte: 8n,
                lastByte: BigInt(content.length - 1),
            });
            const chunks: Buffer[] = [];
            // ASSERT
            for await (const chunk of stream) {
                expect(chunk.length).toBeLessThanOrEqual(STORAGE_ENGINE_READ_RANGE_HIGH_WATER_MARK);
                chunks.push(chunk);
            }
            expect(chunks.length).toBeGreaterThan(1);
            expect(Buffer.concat(chunks)).toEqual(content.subarray(8));

            const cancelled = await service.readRange(objectName, 'objects', {
                initialByte: 0n,
                lastByte: BigInt(content.length - 9),
            });
            for await (const chunk of cancelled) {
                expect(chunk).toHaveLength(STORAGE_ENGINE_READ_RANGE_HIGH_WATER_MARK);
                break;
            }
            await expect(finished(cancelled)).rejects.toMatchObject({ code: 'ABORT_ERR' });
            expect(cancelled.closed).toBe(true);
            await expect(
                service.readRange(objectName, 'objects', {
                    initialByte: 0n,
                    lastByte: BigInt(STORAGE_ENGINE_MAX_READ_RANGE_SIZE_BYTES),
                })
            ).rejects.toBeInstanceOf(StorageEngineByteRangeExceedsMaxSizeError);
        });
    });

    test.runIf(
        (process.platform === 'darwin' || process.platform === 'linux') && process.getuid?.() !== 0
    )(
        'writes under a pre-existing storage root with a search-only parent',
        async ({ onTestFinished }) => {
            // ARRANGE
            const parent = await createTemporaryDirectory(
                { onTestFinished },
                'fsmoad-api-search-only-parent-',
                { beforeCleanup: (directory) => chmod(directory, 0o700) }
            );
            const storageRoot = path.join(parent, 'file-storage');
            const objectsDirectory = path.join(storageRoot, 'objects');
            await mkdir(storageRoot, { mode: 0o700 });
            await chmod(parent, 0o100);
            await expect(readdir(parent)).rejects.toMatchObject({ code: 'EACCES' });

            const service = new LocalStorageEngineService({
                storagePath: storageRoot,
                storageGeneratorService,
            });
            const fileId = '018fe618-6036-7e30-832a-fc1f45d61d7d';
            const payload = Buffer.from('payload');
            // ACT
            for (const objectId of [
                '550e8400-e29b-41d4-a716-446655440000',
                'ac1b6c6f-b4d6-4b89-9d3b-da31415d4936',
            ]) {
                const objectName = `${objectId}_${fileId}`;
                await service.write(payload, objectName, 'objects');
                const objectPath = path.join(
                    objectsDirectory,
                    objectId.slice(0, 2),
                    objectId.slice(2, 4),
                    objectName
                );
                // ASSERT
                expect(await readFile(objectPath)).toEqual(payload);
            }
        }
    );

    test('stores a generated object under the configured root and preserves it on duplicate writes', async (context) => {
        // ARRANGE
        const app = await createTestAppFixture(context);
        const { appConfig, diskSpaceService, storageGeneratorService, storageHandlerService } =
            app.diContainer.cradle;
        const objectId = storageGeneratorService.generateObjectId();
        const fileId = '018fe618-6036-7e30-832a-fc1f45d61d7d';
        const objectName = storageGeneratorService.generateFinalSystemObjectId(objectId, fileId);
        const payload = Buffer.from([0x00, 0xff, 0x80, 0x01]);

        // ACT
        await storageHandlerService.write(payload, objectName, 'objects');
        // ASSERT
        await expect(
            storageHandlerService.write(Buffer.from('replacement'), objectName, 'objects')
        ).rejects.toMatchObject({ code: 'EEXIST' });

        const objectPath = path.join(
            appConfig.storage.path,
            'objects',
            objectId.slice(0, 2),
            objectId.slice(2, 4),
            objectName
        );
        expect(await readFile(objectPath)).toEqual(payload);
        expect(await readdir(path.dirname(objectPath))).toEqual([objectName]);
        const { usedBytes } = await diskSpaceService.getSpace();
        expect(usedBytes).toBe(BigInt(payload.length));
    });

    test('stores staged parts under their upload IDs and objects under their fanout', async ({
        onTestFinished,
    }) => {
        // ARRANGE
        const { storagePath, service } = await createLocalStorageIntegrationFixture(
            { onTestFinished },
            'fsmoad-api-partitions-'
        );
        const uuid = '550e8400-e29b-41d4-a716-446655440000';
        const objectName = `${uuid}_018fe618-6036-7e30-832a-fc1f45d61d7d`;
        const stagedPartName = 'upload-0000000001.part';
        const stagedObjectName = `${uuid}/${stagedPartName}`;
        const objectPayload = Buffer.from('published data');
        const stagedPayload = Buffer.from('staged data');

        // ACT
        await Promise.all([
            service.write(objectPayload, objectName, 'objects'),
            service.write(stagedPayload, stagedObjectName, 'staging'),
        ]);

        // ASSERT
        await expect(
            readFile(path.join(storagePath, 'staging', uuid, stagedPartName))
        ).resolves.toEqual(stagedPayload);
        await expect(
            readFile(path.join(storagePath, 'objects', '55', '0e', objectName))
        ).resolves.toEqual(objectPayload);
        await expect(service.read(stagedObjectName, 'staging')).resolves.toEqual(stagedPayload);
        await expect(service.read(objectName, 'objects')).resolves.toEqual(objectPayload);

        await service.remove(stagedObjectName, 'staging');
        await expect(service.read(stagedObjectName, 'staging')).rejects.toBeInstanceOf(
            StorageEngineObjectNotFoundError
        );
        await expect(service.read(objectName, 'objects')).resolves.toEqual(objectPayload);
    });

    test('merges parts beyond the write buffer limit and publishes exactly one concurrent result', async ({
        onTestFinished,
    }) => {
        // ARRANGE
        const app = await createTestAppFixture({ onTestFinished });
        const { appConfig, storageHandlerService } = app.diContainer.cradle;
        const uploadId = '550e8400-e29b-41d4-a716-446655440000';
        const first = Buffer.alloc(MAX_BUFFER_UPLOAD_SIZE, 0xab);
        const second = Buffer.from([0x00, 0xff, 0x7f]);
        await storageHandlerService.write(second, `${uploadId}/upload-0000000002.part`, 'staging');
        await storageHandlerService.write(first, `${uploadId}/upload-0000000001.part`, 'staging');

        const stagingDirectory = path.join(appConfig.storage.path, 'staging');
        const mergedName = `merged-${uploadId}.tmp`;
        const mergedPath = path.join(stagingDirectory, mergedName);
        // ACT
        const results = await Promise.allSettled([
            storageHandlerService.mergeUploadParts(uploadId, 2),
            storageHandlerService.mergeUploadParts(uploadId, 2),
        ]);

        // ASSERT
        expect(results).toEqual(
            expect.arrayContaining([
                { status: 'fulfilled', value: mergedPath },
                { status: 'rejected', reason: expect.objectContaining({ code: 'EEXIST' }) },
            ])
        );
        const merged = await readFile(mergedPath);
        expect(merged.equals(Buffer.concat([first, second]))).toBe(true);
        const stagingEntries = await readdir(stagingDirectory);
        expect(stagingEntries.toSorted()).toEqual([uploadId, mergedName]);
    });

    test('can retry a merge after a missing part arrives', async ({ onTestFinished }) => {
        // ARRANGE
        const { storagePath, service } = await createLocalStorageIntegrationFixture(
            { onTestFinished },
            'fsmoad-api-merge-retry-'
        );
        const uploadId = '550e8400-e29b-41d4-a716-446655440000';
        const firstName = `${uploadId}/upload-0000000001.part`;
        await service.write(Buffer.from('first'), firstName, 'staging');

        // ACT
        const actual = service.mergeUploadParts(uploadId, 2);

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(StorageEngineUploadPartsMissingError);
        await expect(readdir(path.join(storagePath, 'staging'))).resolves.toEqual([uploadId]);
        await expect(service.read(firstName, 'staging')).resolves.toEqual(Buffer.from('first'));

        await service.write(Buffer.from('second'), `${uploadId}/upload-0000000002.part`, 'staging');
        const mergedPath = await service.mergeUploadParts(uploadId, 2);
        await expect(readFile(mergedPath, 'utf8')).resolves.toBe('firstsecond');
    });

    test('deletes only the selected upload parts and merged file and can repeat cleanup', async ({
        onTestFinished,
    }) => {
        // ARRANGE
        const app = await createTestAppFixture({ onTestFinished });
        const { storageHandlerService } = app.diContainer.cradle;
        const uploadId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';
        const anotherUploadId = '550e8400-e29b-41d4-a716-446655440000';
        const firstPartName = `${uploadId}/upload-0000000001.part`;
        const secondPartName = `${uploadId}/upload-0000000002.part`;
        const otherPartName = `${anotherUploadId}/upload-0000000001.part`;
        const otherPayload = Buffer.from('another upload');
        await storageHandlerService.write(Buffer.from('first'), firstPartName, 'staging');
        await storageHandlerService.write(Buffer.from('second'), secondPartName, 'staging');
        await storageHandlerService.write(otherPayload, otherPartName, 'staging');
        const mergedPath = await storageHandlerService.mergeUploadParts(uploadId, 2);
        const otherMergedPath = await storageHandlerService.mergeUploadParts(anotherUploadId, 1);

        // ACT
        await storageHandlerService.deleteUploadParts(uploadId);
        await storageHandlerService.deleteUploadParts(uploadId);

        // ASSERT
        await expect(storageHandlerService.read(firstPartName, 'staging')).rejects.toBeInstanceOf(
            StorageEngineObjectNotFoundError
        );
        await expect(storageHandlerService.read(secondPartName, 'staging')).rejects.toBeInstanceOf(
            StorageEngineObjectNotFoundError
        );
        await expect(storageHandlerService.read(otherPartName, 'staging')).resolves.toEqual(
            otherPayload
        );
        await expect(readFile(mergedPath)).rejects.toMatchObject({ code: 'ENOENT' });
        await expect(readFile(otherMergedPath)).resolves.toEqual(otherPayload);
    });

    test('releases the merged inode and verifies final-only recovery after restart', async ({
        onTestFinished,
    }) => {
        // ARRANGE
        const app = await createTestAppFixture({ onTestFinished });
        const { appConfig, storageHandlerService } = app.diContainer.cradle;
        const uploadId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';
        const objectName =
            '550e8400-e29b-41d4-a716-446655440000_018fe618-6036-7e30-832a-fc1f45d61d7d';
        const objectPath = path.join(appConfig.storage.path, 'objects', '55', '0e', objectName);
        const first = Buffer.alloc(MAX_BUFFER_UPLOAD_SIZE, 0xab);
        const second = Buffer.from([0x00, 0xff, 0x7f]);
        const contents = Buffer.concat([first, second]);
        const expected = {
            sizeBytes: BigInt(contents.length),
            checksumSha256: storageGeneratorService.generateFileChecksum(contents),
        };
        await storageHandlerService.write(first, `${uploadId}/upload-0000000001.part`, 'staging');
        await storageHandlerService.write(second, `${uploadId}/upload-0000000002.part`, 'staging');
        const mergedPath = await storageHandlerService.mergeUploadParts(uploadId, 2);
        const stagedFile = await stat(mergedPath, { bigint: true });

        // ACT
        await storageHandlerService.releaseUpload(uploadId, objectName, expected);

        const restarted = new LocalStorageEngineService({
            storagePath: appConfig.storage.path,
            storageGeneratorService,
        });
        // ASSERT
        await expect(
            restarted.releaseUpload(uploadId, objectName, {
                ...expected,
                checksumSha256: '0'.repeat(64),
            })
        ).rejects.toBeInstanceOf(StorageEngineReleasedUploadVerificationError);
        await expect(
            restarted.releaseUpload(uploadId, objectName, expected)
        ).resolves.toBeUndefined();

        const releasedFile = await stat(objectPath, { bigint: true });
        expect(releasedFile).toMatchObject({ dev: stagedFile.dev, ino: stagedFile.ino, nlink: 1n });
        const bytes = await storageHandlerService.read(objectName, 'objects');
        expect(bytes.equals(contents)).toBe(true);
        await expect(readdir(path.join(appConfig.storage.path, 'staging'))).resolves.toEqual([]);
    });

    test('rejects a conflicting object and resumes release when the final link matches the staged inode', async ({
        onTestFinished,
    }) => {
        // ARRANGE
        const { storagePath, service } = await createLocalStorageIntegrationFixture(
            { onTestFinished },
            'fsmoad-api-release-retry-'
        );
        const uploadId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';
        const objectName =
            '550e8400-e29b-41d4-a716-446655440000_018fe618-6036-7e30-832a-fc1f45d61d7d';
        const stagedPart = `${uploadId}/upload-0000000001.part`;
        const objectPath = path.join(storagePath, 'objects', '55', '0e', objectName);
        const first = Buffer.from('new content');
        const existing = Buffer.from('existing content');
        await service.write(first, stagedPart, 'staging');
        const mergedPath = await service.mergeUploadParts(uploadId, 1);
        await service.write(existing, objectName, 'objects');

        // ACT
        const actual = service.releaseUpload(uploadId, objectName);

        // ASSERT
        await expect(actual).rejects.toMatchObject({
            code: 'EEXIST',
        });
        await expect(service.read(objectName, 'objects')).resolves.toEqual(existing);
        await expect(service.read(stagedPart, 'staging')).resolves.toEqual(first);
        await expect(readFile(mergedPath)).resolves.toEqual(first);

        await service.remove(objectName, 'objects');
        await link(mergedPath, objectPath);
        await service.releaseUpload(uploadId, objectName);
        await expect(service.read(objectName, 'objects')).resolves.toEqual(first);
        await expect(readdir(path.join(storagePath, 'staging'))).resolves.toEqual([]);
    });

    test.runIf(process.platform === 'darwin' || process.platform === 'linux')(
        'refuses a staged part symlink and leaves no merge output',
        async ({ onTestFinished }) => {
            // ARRANGE
            const { storagePath, service } = await createLocalStorageIntegrationFixture(
                { onTestFinished },
                'fsmoad-api-merge-symlink-'
            );
            const uploadId = '550e8400-e29b-41d4-a716-446655440000';
            const stagingDirectory = path.join(storagePath, 'staging');
            const uploadDirectory = path.join(stagingDirectory, uploadId);
            await service.write(
                Buffer.from('first'),
                `${uploadId}/upload-0000000001.part`,
                'staging'
            );
            await symlink(
                'upload-0000000001.part',
                path.join(uploadDirectory, 'upload-0000000002.part')
            );

            // ACT
            const actual = service.mergeUploadParts(uploadId, 2);

            // ASSERT
            await expect(actual).rejects.toMatchObject({
                code: 'ELOOP',
            });
            await expect(readdir(stagingDirectory)).resolves.toEqual([uploadId]);
        }
    );

    test.runIf(process.platform === 'darwin' || process.platform === 'linux')(
        'cleans up a file-size-limited write and allows the same object to be retried',
        async ({ onTestFinished }) => {
            // ARRANGE
            const fixtureDirectory = await createTemporaryDirectory(
                { onTestFinished },
                'fsmoad-api-partial-write-'
            );
            const storagePath = path.join(fixtureDirectory, 'srv', 'file-storage');
            const objectName =
                '550e8400-e29b-41d4-a716-446655440000_018fe618-6036-7e30-832a-fc1f45d61d7d';
            const objectDirectory = path.join(storagePath, 'objects', '55', '0e');
            const moduleUrl = new URL('local-storage-engine.service.ts', import.meta.url);
            const generatorUrl = new URL(
                '../../../application/services/storage/generator.service.ts',
                import.meta.url
            );
            const execute = promisify(execFile);

            // Restrict only the child process and let Node receive EFBIG instead of SIGXFSZ.
            // ACT
            await execute('sh', [
                '-c',
                'ulimit -S -f 1 && trap "" XFSZ && exec "$@"',
                'sh',
                process.execPath,
                '--input-type=module',
                '--eval',
                `
                    import assert from 'node:assert/strict';
                    import { LocalStorageEngineService } from ${JSON.stringify(moduleUrl.href)};
                    import { StorageGeneratorService } from ${JSON.stringify(generatorUrl.href)};
                    const [storagePath, objectName] = process.argv.slice(1);
                    const service = new LocalStorageEngineService({
                        storagePath,
                        storageGeneratorService: new StorageGeneratorService(),
                    });
                    await assert.rejects(service.write(Buffer.alloc(64 * 1024), objectName, 'objects'), {
                        code: 'EFBIG',
                    });
                `,
                storagePath,
                objectName,
            ]);

            // ASSERT
            expect(await readdir(objectDirectory)).toEqual([]);

            const service = new LocalStorageEngineService({ storagePath, storageGeneratorService });
            const payload = Buffer.alloc(64 * 1024, 0xab);
            await service.write(payload, objectName, 'objects');
            expect(await readFile(path.join(objectDirectory, objectName))).toEqual(payload);
            expect(await readdir(objectDirectory)).toEqual([objectName]);
        }
    );
});
