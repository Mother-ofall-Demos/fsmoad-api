import { Readable } from 'node:stream';

import { describe, expect, test } from 'vitest';

import { createFile } from '../../../../../test/helpers/factories/file.helper.ts';
import { createGetFileByIdContentFixture } from '../../../../../test/helpers/fixtures/files/content.helper.ts';
import { StorageEngineInvalidByteRangeError } from '../../../../domain/errors/storage-engine.errors.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { FILE_STATUS } from '../../../../domain/types/file/status.type.ts';
import { FILE_CONTENT_DISPOSITION } from '../../../../domain/types/storage-engine/file-content-disposition.types.ts';
import {
    FILE_CONTENT_BYTE_RANGE_INVALID,
    FILE_CONTENT_BYTE_RANGE_REQUIRED,
    FILE_NOT_FOUND,
    INSUFFICIENT_FILE_BYTES,
} from '../../../responses/files.responses.ts';
import type { GetFileByIdContentCommand } from './get-file-by-id-content.command.ts';

describe('GetFileByIdContentHandler', () => {
    const file = createFile({ sizeBytes: 4n });
    const command: GetFileByIdContentCommand = {
        applicationId: file.applicationId.value,
        fileId: file.id.value,
        disposition: FILE_CONTENT_DISPOSITION.ATTACHMENT,
    };

    test.each([5_242_881n, 9_007_199_254_740_993n])(
        'requires a range for a persisted size of %s bytes before accessing storage',
        async (sizeBytes) => {
            // ARRANGE
            const { handler, read, readRange } = createGetFileByIdContentFixture(
                createFile({ sizeBytes })
            );

            // ACT
            const actual = await handler.execute(command);

            // ASSERT
            expect(actual).toEqual({
                ok: false,
                reason: FILE_CONTENT_BYTE_RANGE_REQUIRED,
                sizeBytes,
            });
            expect(read).not.toHaveBeenCalled();
            expect(readRange).not.toHaveBeenCalled();
        }
    );

    test('allows a full download of exactly 5 MiB', async () => {
        // ARRANGE
        const { handler, read, readRange } = createGetFileByIdContentFixture(
            createFile({ sizeBytes: 5_242_880n })
        );
        const content = Buffer.alloc(5_242_880);
        read.mockResolvedValueOnce(content);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toMatchObject({
            ok: true,
            value: { fileBuffer: content, headers: { content: { contentLength: 5_242_880n } } },
        });
        expect(readRange).not.toHaveBeenCalled();
    });

    test.each([
        { range: { initialByte: 0n, lastByte: 0n }, content: 'f' },
        { range: { initialByte: 1n, lastByte: 2n }, content: 'il' },
        { range: { initialByte: 0n, lastByte: 3n }, content: 'file' },
    ])('streams the inclusive range $range with binary headers', async ({ range, content }) => {
        // ARRANGE
        const { handler, read, readRange } = createGetFileByIdContentFixture();
        const fileStream = Readable.from([Buffer.from(content)]);
        readRange.mockResolvedValueOnce(fileStream);

        // ACT
        const actual = await handler.execute({ ...command, range });

        // ASSERT
        expect(actual).toMatchObject({
            ok: true,
            value: {
                fileBuffer: fileStream,
                headers: {
                    content: {
                        contentType: 'application/octet-stream',
                        contentLength: BigInt(content.length),
                        contentDisposition: `attachment; filename*=UTF-8''${file.name.value}`,
                    },
                    fsmoad: {
                        fileMimeType: 'application/octet-stream',
                        fileExtension: undefined,
                        fullFileName: file.name.value,
                    },
                },
            },
        });
        expect(readRange).toHaveBeenCalledExactlyOnceWith(
            `${file.objectId.value}_${file.id.value}`,
            'objects',
            range
        );
        expect(read).not.toHaveBeenCalled();
        expect(fileStream.readableDidRead).toBe(false);
        fileStream.destroy();
    });

    test('streams a range of a large file without losing bigint precision', async () => {
        // ARRANGE
        const storedFile = createFile({ sizeBytes: 9_007_199_254_740_997n });
        const { handler, read, readRange } = createGetFileByIdContentFixture(storedFile);
        const range = {
            initialByte: 9_007_199_254_740_994n,
            lastByte: 9_007_199_254_740_996n,
        };
        const fileStream = Readable.from([Buffer.from('abc')]);
        readRange.mockResolvedValueOnce(fileStream);

        // ACT
        const actual = await handler.execute({ ...command, range });

        // ASSERT
        expect(actual).toMatchObject({
            ok: true,
            value: {
                fileBuffer: fileStream,
                headers: {
                    content: { contentLength: 3n, contentType: 'application/octet-stream' },
                },
            },
        });
        expect(readRange).toHaveBeenCalledExactlyOnceWith(
            `${storedFile.objectId.value}_${storedFile.id.value}`,
            'objects',
            range
        );
        expect(read).not.toHaveBeenCalled();
        fileStream.destroy();
    });

    test.each([
        { initialByte: -1n, lastByte: 0n },
        { initialByte: 0n, lastByte: -1n },
        { initialByte: 2n, lastByte: 1n },
        { initialByte: 4n, lastByte: 4n },
    ])('returns an invalid range failure for bounds %o using persisted metadata', async (range) => {
        // ARRANGE
        const { handler, read, readRange } = createGetFileByIdContentFixture();

        // ACT
        const actual = await handler.execute({ ...command, range });

        // ASSERT
        expect(actual).toEqual({
            ok: false,
            reason: FILE_CONTENT_BYTE_RANGE_INVALID,
            sizeBytes: 4n,
        });
        expect(read).not.toHaveBeenCalled();
        expect(readRange).not.toHaveBeenCalled();
    });

    test('returns an invalid range failure when the storage range read rejects', async () => {
        // ARRANGE
        const { handler, read, readRange } = createGetFileByIdContentFixture();
        const range = { initialByte: 1n, lastByte: 2n };
        readRange.mockRejectedValueOnce(new StorageEngineInvalidByteRangeError());

        // ACT
        const actual = await handler.execute({ ...command, range });

        // ASSERT
        expect(actual).toEqual({
            ok: false,
            reason: FILE_CONTENT_BYTE_RANGE_INVALID,
            sizeBytes: 4n,
        });
        expect(readRange).toHaveBeenCalledExactlyOnceWith(
            `${file.objectId.value}_${file.id.value}`,
            'objects',
            range
        );
        expect(read).not.toHaveBeenCalled();
    });

    test('propagates unexpected range read errors unchanged', async () => {
        // ARRANGE
        const { handler, readRange } = createGetFileByIdContentFixture();
        const error = new Error('Storage unavailable');
        readRange.mockRejectedValueOnce(error);

        // ACT
        const actual = handler.execute({ ...command, range: { initialByte: 1n, lastByte: 2n } });

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });

    test('rejects a range larger than 5 MiB before accessing storage', async () => {
        // ARRANGE
        const { handler, readRange } = createGetFileByIdContentFixture(
            createFile({ sizeBytes: 5_242_881n })
        );

        // ACT
        const actual = await handler.execute({
            ...command,
            range: { initialByte: 0n, lastByte: 5_242_880n },
        });

        // ASSERT
        expect(actual).toEqual({
            ok: false,
            reason: FILE_CONTENT_BYTE_RANGE_INVALID,
            sizeBytes: 5_242_881n,
        });
        expect(readRange).not.toHaveBeenCalled();
    });

    test.each([
        [FILE_CONTENT_DISPOSITION.ATTACHMENT, "attachment; filename*=UTF-8''example-file.pdf"],
        [FILE_CONTENT_DISPOSITION.INLINE, "attachment; filename*=UTF-8''example-file.pdf"],
    ])(
        'returns the stored bytes with %s requested for the scoped file',
        async (disposition, contentDisposition) => {
            // ARRANGE
            const { handler, read } = createGetFileByIdContentFixture();
            const fileBuffer = Buffer.from('file');
            read.mockResolvedValueOnce(fileBuffer);

            // ACT
            const actual = await handler.execute({ ...command, disposition });

            // ASSERT
            expect(actual).toEqual(
                success({
                    fileBuffer,
                    headers: {
                        content: {
                            contentType: 'application/pdf',
                            contentLength: 4n,
                            contentDisposition,
                            xContentTypeOptions: 'nosniff',
                            cacheControl: 'private, no-store',
                        },
                        fsmoad: {
                            fileMimeType: 'application/pdf',
                            fileExtension: 'pdf',
                            fileName: 'example-file',
                            fullFileName: 'example-file.pdf',
                        },
                    },
                })
            );

            expect(read).toHaveBeenCalledExactlyOnceWith(
                `${file.objectId.value}_${file.id.value}`,
                'objects'
            );
        }
    );

    test.each([
        ['missing', null],
        ['pending', createFile({ status: FILE_STATUS.PENDING })],
    ])('returns file not found for a %s file without reading storage', async (_label, result) => {
        // ARRANGE
        const { handler, filesRepository, read } = createGetFileByIdContentFixture();
        filesRepository.findByIdForApplication.mockResolvedValueOnce(result);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(FILE_NOT_FOUND));
        expect(read).not.toHaveBeenCalled();
    });

    test('looks up the file within the supplied application and workspace', async () => {
        // ARRANGE
        const { handler, filesRepository, read } = createGetFileByIdContentFixture();
        const fileBuffer = Buffer.from('file');
        filesRepository.findById.mockResolvedValueOnce(file);
        read.mockResolvedValueOnce(fileBuffer);

        // ACT
        const result = await handler.execute({
            ...command,
            workspaceId: file.workspaceId.value.toUpperCase(),
        });

        // ASSERT
        expect(result).toMatchObject({ ok: true, value: { fileBuffer } });
    });

    test('returns file not found when storage provides no buffer', async () => {
        // ARRANGE
        const { handler } = createGetFileByIdContentFixture();

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(FILE_NOT_FOUND));
    });

    test.each([
        ['shorter', Buffer.from('abc')],
        ['longer', Buffer.from('different size')],
    ])(
        'returns insufficient file bytes when the stored content is %s than the recorded size',
        async (_length, fileBuffer) => {
            // ARRANGE
            const { handler, read } = createGetFileByIdContentFixture();
            read.mockResolvedValueOnce(fileBuffer);

            // ACT
            const actual = await handler.execute(command);

            // ASSERT
            expect(actual).toEqual(failure(INSUFFICIENT_FILE_BYTES));
        }
    );
});
