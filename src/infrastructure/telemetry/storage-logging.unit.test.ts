import { once } from 'node:events';
import { PassThrough, Readable } from 'node:stream';
import { buffer } from 'node:stream/consumers';

import { describe, expect, test, vi } from 'vitest';

import { createStorageLoggingFixture } from '../../../test/helpers/fixtures/storage-logging.helper.ts';
import { DomainError } from '../../domain/errors/domain.error.ts';
import { StorageEngineObjectNotFoundError } from '../../domain/errors/storage-engine.errors.ts';
import { withDiskSpaceLogging, withStorageHealthLogging } from './storage-logging.ts';

describe('storage logging', () => {
    test('preserves operation arguments and results and logs successes without file contents', async () => {
        // ARRANGE
        const { engine, logger, observed } = createStorageLoggingFixture();
        const content = Buffer.from('private file contents');
        const evidence = { sizeBytes: 21n, checksumSha256: 'checksum' };
        engine.read.mockResolvedValue(content);
        engine.mergeUploadParts.mockResolvedValue('/private/staging/merged');
        engine.prepareUpload.mockResolvedValue(evidence);

        await observed.write(content, 'object', 'objects');
        // ACT
        const actual = await observed.read('object', 'objects');

        // ASSERT
        expect(actual).toBe(content);
        await observed.remove('object', 'objects');
        expect(await observed.mergeUploadParts('upload', 2)).toBe('/private/staging/merged');
        expect(await observed.prepareUpload('upload', 2)).toBe(evidence);
        await observed.releaseUpload('upload', 'object', evidence);
        await observed.deleteUploadParts('upload');

        expect(engine.write).toHaveBeenCalledExactlyOnceWith(content, 'object', 'objects');
        expect(engine.read).toHaveBeenCalledExactlyOnceWith('object', 'objects');
        expect(engine.remove).toHaveBeenCalledExactlyOnceWith('object', 'objects');
        expect(engine.mergeUploadParts).toHaveBeenCalledExactlyOnceWith('upload', 2);
        expect(engine.prepareUpload).toHaveBeenCalledExactlyOnceWith('upload', 2);
        expect(engine.releaseUpload).toHaveBeenCalledExactlyOnceWith('upload', 'object', evidence);
        expect(engine.deleteUploadParts).toHaveBeenCalledExactlyOnceWith('upload');
        expect(logger.info.mock.calls.map(([fields]) => fields.operation)).toEqual([
            'write',
            'read',
            'remove',
            'mergeUploadParts',
            'prepareUpload',
            'releaseUpload',
            'deleteUploadParts',
        ]);
        expect(JSON.stringify(logger.info.mock.calls)).not.toContain('private file contents');
        expect(logger.warn).not.toHaveBeenCalled();
        expect(logger.error).not.toHaveBeenCalled();
    });

    test.each([
        [new StorageEngineObjectNotFoundError(), 'warn'],
        [Object.assign(new DomainError('server failure'), { statusCode: 500 }), 'error'],
        [Object.assign(new DomainError('untyped status'), { statusCode: '400' }), 'error'],
        [new DomainError('domain failure'), 'error'],
        [Object.assign(new Error('already exists'), { code: 'EEXIST' }), 'warn'],
        [Object.assign(new Error('disk full'), { code: 'ENOSPC' }), 'error'],
        [new Error('I/O failure'), 'error'],
        ['non-error rejection', 'error'],
    ] as const)('logs %s at %s and preserves the rejection', async (error, level) => {
        // ARRANGE
        const { engine, logger, observed } = createStorageLoggingFixture();
        engine.read.mockRejectedValue(error);
        // ACT
        const actual = observed.read('object', 'staging');

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(logger[level]).toHaveBeenCalledExactlyOnceWith(
            { operation: 'read', objectName: 'object', partition: 'staging', err: error },
            level === 'warn' ? 'Storage operation rejected' : 'Storage operation failed'
        );
        expect(logger.info).not.toHaveBeenCalled();
    });

    test('waits for range consumption before recording success', async () => {
        // ARRANGE
        const { engine, logger, observed } = createStorageLoggingFixture();
        const stream = Readable.from([Buffer.from('bytes')]);
        engine.readRange.mockResolvedValue(stream);
        const range = { initialByte: 0n, lastByte: 4n };
        // ACT
        const result = await observed.readRange('object', 'objects', range);
        // ASSERT
        expect(result).toBe(stream);
        expect(logger.info).not.toHaveBeenCalled();
        expect(await buffer(result)).toEqual(Buffer.from('bytes'));
        expect(engine.readRange).toHaveBeenCalledExactlyOnceWith('object', 'objects', range);
        expect(logger.info).toHaveBeenCalledExactlyOnceWith(
            {
                operation: 'readRange',
                objectName: 'object',
                partition: 'objects',
                initialByte: '0',
                lastByte: '4',
            },
            'Storage range read completed'
        );
        expect(logger.warn).not.toHaveBeenCalled();
    });

    test('records range validation failures before a stream is returned', async () => {
        // ARRANGE
        const { engine, logger, observed } = createStorageLoggingFixture();
        const error = new StorageEngineObjectNotFoundError();
        engine.readRange.mockRejectedValue(error);
        // ACT
        const actual = observed.readRange('object', 'objects', { initialByte: 0n, lastByte: 1n });

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(logger.warn).toHaveBeenCalledWith(
            expect.objectContaining({ err: error }),
            'Storage operation rejected'
        );
        expect(logger.info).not.toHaveBeenCalled();
    });

    test('records late stream failures without recording success', async () => {
        // ARRANGE
        const { engine, logger, observed } = createStorageLoggingFixture();
        const error = new Error('read failed');
        const stream = new PassThrough();
        engine.readRange.mockResolvedValue(stream);
        const result = await observed.readRange('object', 'objects', {
            initialByte: 0n,
            lastByte: 1n,
        });
        // ACT
        const consumed = buffer(result);
        stream.destroy(error);
        // ASSERT
        await expect(consumed).rejects.toBe(error);
        expect(logger.error).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ err: error }),
            'Storage operation failed'
        );
        expect(logger.info).not.toHaveBeenCalled();
        expect(logger.warn).not.toHaveBeenCalled();
    });

    test('warns when a range stream closes before completion', async () => {
        // ARRANGE
        const { engine, logger, observed } = createStorageLoggingFixture();
        const stream = new PassThrough();
        engine.readRange.mockResolvedValue(stream);
        await observed.readRange('object', 'objects', { initialByte: 0n, lastByte: 1n });
        const closed = once(stream, 'close');
        stream.destroy();
        // ACT
        await closed;
        // ASSERT
        expect(logger.warn).toHaveBeenCalledWith(
            expect.objectContaining({ operation: 'readRange' }),
            'Storage range read interrupted'
        );
        expect(logger.info).not.toHaveBeenCalled();
    });

    test('observes disk measurements and storage health checks', async () => {
        // ARRANGE
        const { logger } = createStorageLoggingFixture();
        const snapshot = { usedBytes: 5n, availableBytes: 50n };
        const disk = withDiskSpaceLogging(
            {
                getTotalDiskSpace: vi.fn().mockResolvedValue(100n),
                getAvailableDiskSpace: vi.fn().mockResolvedValue(50n),
                getSpace: vi.fn().mockResolvedValue(snapshot),
            },
            logger
        );
        // ACT
        const actual = await disk.getTotalDiskSpace();

        // ASSERT
        expect(actual).toBe(100n);
        expect(await disk.getAvailableDiskSpace()).toBe(50n);
        expect(await disk.getSpace()).toBe(snapshot);
        const check = vi.fn(() => Promise.resolve());
        const health = withStorageHealthLogging({ check }, logger, 'objects');
        await health.check();
        expect(logger.info.mock.calls.map(([fields]) => fields.operation)).toEqual([
            'getTotalDiskSpace',
            'getAvailableDiskSpace',
            'getSpace',
            'healthCheck',
        ]);
        const error = new Error('disk unavailable');
        check.mockRejectedValueOnce(error);
        await expect(health.check()).rejects.toBe(error);
        expect(logger.error).toHaveBeenCalledWith(
            { operation: 'healthCheck', partition: 'objects', err: error },
            'Storage operation failed'
        );
    });
});
