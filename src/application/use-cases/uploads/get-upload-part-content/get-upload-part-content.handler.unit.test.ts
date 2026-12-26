import { describe, expect, test } from 'vitest';

import { createFile } from '../../../../../test/helpers/factories/file.helper.ts';
import {
    createUploadSession,
    createUploadSessionFileChunk,
} from '../../../../../test/helpers/factories/upload-session.helper.ts';
import {
    createGetUploadPartContentFixture,
    filePublicationMetadata,
} from '../../../../../test/helpers/fixtures/uploads/get-upload-part-content.helper.ts';
import { DomainError } from '../../../../domain/errors/domain.error.ts';
import {
    StorageEngineByteRangeExceedsMaxSizeError,
    StorageEngineInvalidByteRangeError,
    StorageEngineObjectNotFoundError,
} from '../../../../domain/errors/storage-engine.errors.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { FILE_STATUS } from '../../../../domain/types/file/status.type.ts';
import { UPLOAD_SESSION_STATUS } from '../../../../domain/types/upload-session/session-status.types.ts';
import { FILE_NOT_FOUND } from '../../../responses/files.responses.ts';
import {
    UPLOAD_SESSION_NOT_FOUND,
    UPLOAD_SESSION_PART_NOT_FOUND,
} from '../../../responses/upload-sessions.responses.ts';
import {
    FILE_CHUNK_CONFLICT,
    UPLOAD_SESSION_NOT_COMPLETED,
} from './get-upload-part-content.result.ts';

describe('GetUploadPartContentHandler', () => {
    test.each(['partNumber', 'partId'] as const)(
        'returns the chunk selected by %s with the file content binary headers',
        async (selector) => {
            // ARRANGE
            const {
                handler,
                command,
                upload,
                chunk,
                content,
                uploadSessionFileChunksRepository,
                storage,
            } = createGetUploadPartContentFixture();

            // ACT
            const actual = handler.execute({
                applicationId: command.applicationId.toUpperCase(),
                uploadSessionId: command.uploadSessionId.toUpperCase(),
                ...(selector === 'partNumber'
                    ? { partNumber: chunk.partSign.value }
                    : { partId: chunk.id.value.toUpperCase() }),
            });

            // ASSERT
            await expect(actual).resolves.toEqual(
                success({
                    fileBuffer: content,
                    headers: {
                        content: {
                            contentType: 'application/octet-stream',
                            contentLength: 4n,
                            contentDisposition: "attachment; filename*=UTF-8''example-file",
                            xContentTypeOptions: 'nosniff',
                            cacheControl: 'private, no-store',
                        },
                        fsmoad: {
                            fileMimeType: 'application/octet-stream',
                            fileExtension: undefined,
                            fileName: 'example-file',
                            fullFileName: 'example-file',
                        },
                    },
                })
            );

            if (selector === 'partNumber') {
                expect(
                    uploadSessionFileChunksRepository.findByPartSign
                ).toHaveBeenCalledExactlyOnceWith(upload.id, chunk.partSign);
                expect(uploadSessionFileChunksRepository.findById).not.toHaveBeenCalled();
            } else {
                expect(uploadSessionFileChunksRepository.findById).toHaveBeenCalledExactlyOnceWith(
                    upload.id,
                    chunk.id
                );
                expect(uploadSessionFileChunksRepository.findByPartSign).not.toHaveBeenCalled();
            }
            expect(content.readableDidRead).toBe(false);

            expect(storage.readRange).toHaveBeenCalledExactlyOnceWith(
                'c4a5d97b-7b50-46df-9889-c8f5fc17cc82_c4a5d97b-7b50-46df-9889-c8f5fc17cc80',
                'objects',
                { initialByte: 9_007_199_254_740_993n, lastByte: 9_007_199_254_740_996n }
            );
            expect(storage.read).not.toHaveBeenCalled();
        }
    );

    test('returns session not found before looking up parts or reading storage', async () => {
        // ARRANGE
        const { handler, command, uploadSessionsRepository, storage } =
            createGetUploadPartContentFixture();
        uploadSessionsRepository.findById.mockResolvedValue(null);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toEqual(failure(UPLOAD_SESSION_NOT_FOUND));

        expect(storage.readRange).not.toHaveBeenCalled();
    });

    test.each([
        UPLOAD_SESSION_STATUS.CREATED,
        UPLOAD_SESSION_STATUS.UPLOADING,
        UPLOAD_SESSION_STATUS.COMMITTING,
        UPLOAD_SESSION_STATUS.ABORTED,
        UPLOAD_SESSION_STATUS.EXPIRED,
        UPLOAD_SESSION_STATUS.FAILED,
    ])('rejects a %s session before looking up parts or reading storage', async (status) => {
        // ARRANGE
        const { handler, command, storage } = createGetUploadPartContentFixture(
            undefined,
            createUploadSession({ status, filePublicationMetadata })
        );

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toEqual(failure(UPLOAD_SESSION_NOT_COMPLETED));

        expect(storage.readRange).not.toHaveBeenCalled();
        expect(storage.read).not.toHaveBeenCalled();
    });

    test.each(['partNumber', 'partId'] as const)(
        'returns part not found for a %s outside the authorized session',
        async (selector) => {
            // ARRANGE
            const { handler, command, chunk, uploadSessionFileChunksRepository, storage } =
                createGetUploadPartContentFixture();
            uploadSessionFileChunksRepository.findByPartSign.mockResolvedValue(null);
            uploadSessionFileChunksRepository.findById.mockResolvedValue(null);

            // ACT
            const actual = handler.execute({
                ...command,
                partNumber: selector === 'partNumber' ? command.partNumber : undefined,
                partId: selector === 'partId' ? chunk.id.value : undefined,
            });

            // ASSERT
            await expect(actual).resolves.toEqual(failure(UPLOAD_SESSION_PART_NOT_FOUND));
            expect(storage.readRange).not.toHaveBeenCalled();
        }
    );

    test.each([
        {},
        { partNumber: 0 },
        { partNumber: -1 },
        { partNumber: 1.5 },
        { partNumber: Number.NaN },
        { partId: 'invalid' },
    ])('returns part not found for an invalid selector %o', async (selector) => {
        // ARRANGE
        const { handler, command, storage } = createGetUploadPartContentFixture();

        // ACT
        const actual = handler.execute({ ...command, partNumber: undefined, ...selector });

        // ASSERT
        await expect(actual).resolves.toEqual(failure(UPLOAD_SESSION_PART_NOT_FOUND));

        expect(storage.readRange).not.toHaveBeenCalled();
    });

    test('prefers a valid part number when both selectors are supplied', async () => {
        // ARRANGE
        const { handler, command, chunk } = createGetUploadPartContentFixture();

        // ACT
        const actual = handler.execute({ ...command, partId: chunk.id.value });

        // ASSERT
        await expect(actual).resolves.toMatchObject({ ok: true });
    });

    test('uses the part ID when the supplied part number is invalid', async () => {
        // ARRANGE
        const { handler, command, chunk } = createGetUploadPartContentFixture();

        // ACT
        const actual = handler.execute({ ...command, partNumber: 0, partId: chunk.id.value });

        // ASSERT
        await expect(actual).resolves.toMatchObject({ ok: true });
    });

    test('returns part not found when the final object lookup rejects as missing', async () => {
        // ARRANGE
        const { handler, command, storage } = createGetUploadPartContentFixture();
        storage.readRange.mockRejectedValue(new StorageEngineObjectNotFoundError());

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toEqual(failure(UPLOAD_SESSION_PART_NOT_FOUND));
    });

    test('returns part not found when the upload has no final object metadata', async () => {
        // ARRANGE
        const { handler, command, storage } = createGetUploadPartContentFixture(
            undefined,
            createUploadSession({ status: UPLOAD_SESSION_STATUS.COMPLETED })
        );

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toEqual(failure(UPLOAD_SESSION_PART_NOT_FOUND));
        expect(storage.readRange).not.toHaveBeenCalled();
        expect(storage.read).not.toHaveBeenCalled();
    });

    test.each([
        { label: 'missing', file: null },
        { label: 'pending', file: createFile({ status: FILE_STATUS.PENDING }) },
        { label: 'processing', file: createFile({ status: FILE_STATUS.PROCESSING }) },
        { label: 'failed', file: createFile({ status: FILE_STATUS.FAILED }) },
        {
            label: 'soft-deleted during retention',
            file: createFile({
                status: FILE_STATUS.DELETED,
                deletedAt: new Date('2026-12-15T10:00:00.000Z'),
                retentionUntil: new Date('2026-12-22T10:00:00.000Z'),
            }),
        },
    ])(
        'returns file not found for a $label published file before reading storage',
        async ({ file }) => {
            // ARRANGE
            const { handler, command, filesRepository, storage } =
                createGetUploadPartContentFixture();
            filesRepository.findByIdForApplication.mockResolvedValue(file);

            // ACT
            const actual = handler.execute(command);

            // ASSERT
            await expect(actual).resolves.toEqual(failure(FILE_NOT_FOUND));
            expect(storage.readRange).not.toHaveBeenCalled();
            expect(storage.read).not.toHaveBeenCalled();
        }
    );

    test('reads the object of the resolved file when publication metadata has a different object ID', async () => {
        // ARRANGE
        const { handler, command, file, filesRepository, storage } =
            createGetUploadPartContentFixture();
        const resolvedFile = createFile({
            id: file.id.value,
            objectId: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc83',
            sizeBytes: file.sizeBytes.value,
        });
        filesRepository.findByIdForApplication.mockResolvedValue(resolvedFile);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toMatchObject({ ok: true });
        expect(storage.readRange).toHaveBeenCalledExactlyOnceWith(
            `${resolvedFile.objectId.value}_${resolvedFile.id.value}`,
            'objects',
            { initialByte: 9_007_199_254_740_993n, lastByte: 9_007_199_254_740_996n }
        );
    });

    test.each([
        { initialByte: '0', lastByte: '0' },
        { initialByte: '4', lastByte: '3' },
        { initialByte: '9007199254740993', lastByte: '9007199254740998' },
    ])('returns a conflict for an invalid chunk range %o', async (range) => {
        // ARRANGE
        const { handler, command, storage } = createGetUploadPartContentFixture(
            createUploadSessionFileChunk(range)
        );

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toEqual(failure(FILE_CHUNK_CONFLICT));
        expect(storage.readRange).not.toHaveBeenCalled();
    });

    test('returns a conflict when the storage range read rejects as invalid', async () => {
        // ARRANGE
        const { handler, command, storage } = createGetUploadPartContentFixture();
        storage.readRange.mockRejectedValue(new StorageEngineInvalidByteRangeError());

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toEqual(failure(FILE_CHUNK_CONFLICT));
    });

    test('propagates the storage engine range-size limit error', async () => {
        // ARRANGE
        const { handler, command, storage } = createGetUploadPartContentFixture(
            createUploadSessionFileChunk({ initialByte: '0', lastByte: '5242881' })
        );
        const error = new StorageEngineByteRangeExceedsMaxSizeError();
        storage.readRange.mockRejectedValue(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });

    test.each(['applicationId', 'uploadSessionId'] as const)(
        'rejects an invalid %s before accessing the repositories',
        async (field) => {
            // ARRANGE
            const { handler, command, storage } = createGetUploadPartContentFixture();

            // ACT
            const actual = handler.execute({ ...command, [field]: 'invalid' });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);

            expect(storage.readRange).not.toHaveBeenCalled();
        }
    );

    test.each(['session', 'partNumber', 'partId', 'file', 'storage'] as const)(
        'propagates unexpected %s errors',
        async (source) => {
            // ARRANGE
            const {
                handler,
                command,
                chunk,
                uploadSessionsRepository,
                uploadSessionFileChunksRepository,
                filesRepository,
                storage,
            } = createGetUploadPartContentFixture();
            const error = new Error('Service unavailable');
            switch (source) {
                case 'session': {
                    uploadSessionsRepository.findById.mockRejectedValue(error);
                    break;
                }
                case 'partNumber': {
                    uploadSessionFileChunksRepository.findByPartSign.mockRejectedValue(error);
                    break;
                }
                case 'partId': {
                    uploadSessionFileChunksRepository.findById.mockRejectedValue(error);
                    break;
                }
                case 'file': {
                    filesRepository.findByIdForApplication.mockRejectedValue(error);
                    break;
                }
                default: {
                    storage.readRange.mockRejectedValue(error);
                }
            }

            // ACT
            const actual = handler.execute({
                ...command,
                partNumber: source === 'partId' ? undefined : command.partNumber,
                partId: source === 'partId' ? chunk.id.value : undefined,
            });

            // ASSERT
            await expect(actual).rejects.toBe(error);
        }
    );
});
