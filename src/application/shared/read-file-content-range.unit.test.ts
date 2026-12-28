import { Readable } from 'node:stream';

import { describe, expect, test } from 'vitest';

import { createFile } from '../../../test/helpers/factories/file.helper.ts';
import { createMockLocalStorageEngineService } from '../../../test/helpers/services/local-storage-engine.helper.ts';
import {
    StorageEngineByteRangeExceedsMaxSizeError,
    StorageEngineInvalidByteRangeError,
    StorageEngineObjectNotFoundError,
} from '../../domain/errors/storage-engine.errors.ts';
import { FILE_CONTENT_DISPOSITION } from '../../domain/types/storage-engine/file-content-disposition.types.ts';
import { readFileContentRange } from './read-file-content-range.ts';

describe('readFileContentRange', () => {
    const file = createFile({ name: 'report-final', sizeBytes: 10n });
    const objectName = `${file.objectId.value}_${file.id.value}`;

    test.each([FILE_CONTENT_DISPOSITION.ATTACHMENT, FILE_CONTENT_DISPOSITION.INLINE])(
        'preserves the unconsumed stream and creates binary headers for %s',
        async (disposition) => {
            // ARRANGE
            const storageHandlerService = createMockLocalStorageEngineService();
            const fileStream = Readable.from([Buffer.from([0x00, 0xff, 0x80])]);
            storageHandlerService.readRange.mockResolvedValueOnce(fileStream);
            const range = { initialByte: 2n, lastByte: 4n };

            // ACT
            const result = await readFileContentRange({
                file,
                objectName,
                range,
                disposition,
                storageHandlerService,
            });

            // ASSERT
            expect(result.fileBuffer).toBe(fileStream);
            expect(fileStream.readableDidRead).toBe(false);
            expect(result.headers).toEqual({
                content: {
                    contentType: 'application/octet-stream',
                    contentLength: 3n,
                    contentDisposition: "attachment; filename*=UTF-8''report-final",
                    xContentTypeOptions: 'nosniff',
                    cacheControl: 'private, no-store',
                },
                fsmoad: {
                    fileMimeType: 'application/octet-stream',
                    fileExtension: undefined,
                    fileName: 'report-final',
                    fullFileName: 'report-final',
                },
            });
            expect(storageHandlerService.readRange).toHaveBeenCalledExactlyOnceWith(
                objectName,
                'objects',
                range
            );
            expect(storageHandlerService.read).not.toHaveBeenCalled();
            fileStream.destroy();
        }
    );

    test.each([
        { initialByte: 0n, lastByte: 0n, expectedLength: 1n },
        { initialByte: 4n, lastByte: 8n, expectedLength: 5n },
        { initialByte: 9n, lastByte: 9n, expectedLength: 1n },
        { initialByte: 0n, lastByte: 9n, expectedLength: 10n },
    ])(
        'accepts inclusive bounds $initialByte–$lastByte with length $expectedLength',
        async ({ initialByte, lastByte, expectedLength }) => {
            // ARRANGE
            const storageHandlerService = createMockLocalStorageEngineService();
            const fileStream = Readable.from([]);
            storageHandlerService.readRange.mockResolvedValueOnce(fileStream);

            // ACT
            const result = await readFileContentRange({
                file,
                objectName,
                range: { initialByte, lastByte },
                disposition: FILE_CONTENT_DISPOSITION.ATTACHMENT,
                storageHandlerService,
            });

            // ASSERT
            expect(result.headers.content.contentLength).toBe(expectedLength);
            expect(storageHandlerService.readRange).toHaveBeenCalledExactlyOnceWith(
                objectName,
                'objects',
                { initialByte, lastByte }
            );
            fileStream.destroy();
        }
    );

    test.each([
        {
            sizeBytes: 5_242_890n,
            initialByte: 0n,
            expectedLastByte: 5_242_879n,
            expectedLength: 5_242_880n,
        },
        {
            sizeBytes: 10_485_760n,
            initialByte: 7n,
            expectedLastByte: 5_242_886n,
            expectedLength: 5_242_880n,
        },
        {
            sizeBytes: 5_242_880n,
            initialByte: 0n,
            expectedLastByte: 5_242_879n,
            expectedLength: 5_242_880n,
        },
        { sizeBytes: 10n, initialByte: 0n, expectedLastByte: 9n, expectedLength: 10n },
        { sizeBytes: 10n, initialByte: 4n, expectedLastByte: 9n, expectedLength: 6n },
        { sizeBytes: 10n, initialByte: 9n, expectedLastByte: 9n, expectedLength: 1n },
        {
            sizeBytes: 9_007_199_259_983_882n,
            initialByte: 9_007_199_254_740_993n,
            expectedLastByte: 9_007_199_259_983_872n,
            expectedLength: 5_242_880n,
        },
    ])(
        'resolves an open-ended range at $initialByte in a $sizeBytes-byte file',
        async ({ sizeBytes, initialByte, expectedLastByte, expectedLength }) => {
            // ARRANGE
            const storageHandlerService = createMockLocalStorageEngineService();
            const fileStream = Readable.from([]);
            storageHandlerService.readRange.mockResolvedValueOnce(fileStream);
            const range = { initialByte, lastByte: undefined };

            // ACT
            const result = await readFileContentRange({
                file: createFile({ sizeBytes }),
                objectName,
                range,
                disposition: FILE_CONTENT_DISPOSITION.ATTACHMENT,
                storageHandlerService,
            });

            // ASSERT
            expect(result.fileBuffer).toBe(fileStream);
            expect(result.headers.content.contentLength).toBe(expectedLength);
            expect(storageHandlerService.readRange).toHaveBeenCalledExactlyOnceWith(
                objectName,
                'objects',
                { initialByte, lastByte: expectedLastByte }
            );
            expect(range.lastByte).toBeUndefined();
            fileStream.destroy();
        }
    );

    test.each([
        { range: { initialByte: 8n, lastByte: 100n }, expectedStart: 8n },
        { range: { suffixLength: 2n }, expectedStart: 8n },
        { range: { suffixLength: 100n }, expectedStart: 0n },
    ])('resolves $range against the file length', async ({ range, expectedStart }) => {
        // ARRANGE
        const storageHandlerService = createMockLocalStorageEngineService();
        const fileStream = Readable.from([]);
        storageHandlerService.readRange.mockResolvedValueOnce(fileStream);

        // ACT
        const result = await readFileContentRange({
            file,
            objectName,
            range,
            disposition: FILE_CONTENT_DISPOSITION.ATTACHMENT,
            storageHandlerService,
        });

        // ASSERT
        expect(result.byteRange).toEqual({
            initialByte: expectedStart,
            lastByte: 9n,
            totalSize: 10n,
        });
        expect(storageHandlerService.readRange).toHaveBeenCalledExactlyOnceWith(
            objectName,
            'objects',
            { initialByte: expectedStart, lastByte: 9n }
        );
        fileStream.destroy();
    });

    test('accepts a range with no lastByte property', async () => {
        // ARRANGE
        const storageHandlerService = createMockLocalStorageEngineService();
        const fileStream = Readable.from([]);
        storageHandlerService.readRange.mockResolvedValueOnce(fileStream);

        // ACT
        const result = await readFileContentRange({
            file,
            objectName,
            range: { initialByte: 2n },
            disposition: FILE_CONTENT_DISPOSITION.ATTACHMENT,
            storageHandlerService,
        });

        // ASSERT
        expect(result.headers.content.contentLength).toBe(8n);
        expect(storageHandlerService.readRange).toHaveBeenCalledExactlyOnceWith(
            objectName,
            'objects',
            { initialByte: 2n, lastByte: 9n }
        );
        fileStream.destroy();
    });

    test.each([
        { sizeBytes: 10n, initialByte: -1n },
        { sizeBytes: 10n, initialByte: 10n },
        { sizeBytes: 10n, initialByte: 11n },
        { sizeBytes: 0n, initialByte: 0n },
    ])('rejects invalid open-ended bounds %o', async ({ sizeBytes, initialByte }) => {
        // ARRANGE
        const storageHandlerService = createMockLocalStorageEngineService();

        // ACT
        const actual = readFileContentRange({
            file: createFile({ sizeBytes }),
            objectName,
            range: { initialByte, lastByte: undefined },
            disposition: FILE_CONTENT_DISPOSITION.ATTACHMENT,
            storageHandlerService,
        });

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(StorageEngineInvalidByteRangeError);
        expect(storageHandlerService.readRange).not.toHaveBeenCalled();
    });

    test.each([
        { initialByte: -1n, lastByte: 0n },
        { initialByte: 0n, lastByte: -1n },
        { initialByte: 4n, lastByte: 3n },
        { suffixLength: 0n },
        { initialByte: 10n, lastByte: 10n },
    ])('rejects invalid bounds %o before reading storage', async (range) => {
        // ARRANGE
        const storageHandlerService = createMockLocalStorageEngineService();

        // ACT
        const actual = readFileContentRange({
            file,
            objectName,
            range,
            disposition: FILE_CONTENT_DISPOSITION.ATTACHMENT,
            storageHandlerService,
        });

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(StorageEngineInvalidByteRangeError);
        expect(storageHandlerService.readRange).not.toHaveBeenCalled();
        expect(storageHandlerService.read).not.toHaveBeenCalled();
    });

    test('rejects a range for an empty file before reading storage', async () => {
        // ARRANGE
        const storageHandlerService = createMockLocalStorageEngineService();

        // ACT
        const actual = readFileContentRange({
            file: createFile({ sizeBytes: 0n }),
            objectName,
            range: { initialByte: 0n, lastByte: 0n },
            disposition: FILE_CONTENT_DISPOSITION.ATTACHMENT,
            storageHandlerService,
        });

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(StorageEngineInvalidByteRangeError);
        expect(storageHandlerService.readRange).not.toHaveBeenCalled();
    });

    test('preserves bigint offsets larger than Number.MAX_SAFE_INTEGER', async () => {
        // ARRANGE
        const storageHandlerService = createMockLocalStorageEngineService();
        const fileStream = Readable.from([Buffer.from('abc')]);
        storageHandlerService.readRange.mockResolvedValueOnce(fileStream);
        const range = {
            initialByte: 9_007_199_254_740_994n,
            lastByte: 9_007_199_254_740_996n,
        };

        // ACT
        const result = await readFileContentRange({
            file: createFile({ sizeBytes: 9_007_199_254_740_997n }),
            objectName,
            range,
            disposition: FILE_CONTENT_DISPOSITION.ATTACHMENT,
            storageHandlerService,
        });

        // ASSERT
        expect(result.headers.content.contentLength).toBe(3n);
        expect(storageHandlerService.readRange).toHaveBeenCalledExactlyOnceWith(
            objectName,
            'objects',
            range
        );
        fileStream.destroy();
    });

    test.each([
        new StorageEngineByteRangeExceedsMaxSizeError(),
        new StorageEngineObjectNotFoundError(),
        new Error('Storage unavailable'),
    ])('propagates storage failures unchanged (%s)', async (error) => {
        // ARRANGE
        const storageHandlerService = createMockLocalStorageEngineService();
        storageHandlerService.readRange.mockRejectedValueOnce(error);

        // ACT
        const actual = readFileContentRange({
            file,
            objectName,
            range: { initialByte: 0n, lastByte: 0n },
            disposition: FILE_CONTENT_DISPOSITION.ATTACHMENT,
            storageHandlerService,
        });

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
