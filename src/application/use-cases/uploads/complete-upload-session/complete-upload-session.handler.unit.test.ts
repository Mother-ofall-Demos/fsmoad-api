import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import {
    createUploadSession,
    createUploadSessionFileChunk,
} from '../../../../../test/helpers/factories/upload-session.helper.ts';
import {
    applicationId,
    createCompleteUploadSessionFixture,
    fileId,
    filePublicationMetadata,
    now,
    uploadId,
} from '../../../../../test/helpers/fixtures/uploads/complete-upload-session.helper.ts';
import { StorageEngineUploadPartsMissingError } from '../../../../domain/errors/storage-engine.errors.ts';
import { failure } from '../../../../domain/shared/result.shared.ts';
import { UPLOAD_SESSION_NOT_FOUND } from '../../../responses/upload-sessions.responses.ts';
import {
    UPLOAD_CANNOT_BE_COMPLETED,
    UPLOAD_PARTS_INCOMPLETE,
} from './complete-upload-session.result.ts';

const command = { applicationId, uploadId };

describe('CompleteUploadSessionHandler', () => {
    test('commits evidence before release and converts the reservation with the file insert', async () => {
        // ARRANGE
        const { handler, storage, upload, events, applicationsRepository } =
            createCompleteUploadSessionFixture();
        storage.releaseUpload.mockImplementation(async () => {
            expect(events).toEqual(['begin', 'commit', 'begin']);
            expect(upload).toMatchObject({
                filePublicationMetadata: {
                    value: {
                        ...filePublicationMetadata,
                        objectId: expect.any(String),
                    },
                },
                status: {
                    value: 'committing',
                },
            });
        });

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toMatchObject({
            ok: true,
            value: { id: fileId, status: 'READY', sizeBytes: '3' },
        });
        expect(storage.prepareUpload).toHaveBeenCalledExactlyOnceWith(uploadId, 1);
        expect(storage.releaseUpload).toHaveBeenCalledExactlyOnceWith(
            uploadId,
            expect.stringMatching(new RegExp(`^[a-f0-9-]{36}_${fileId}$`)),
            { sizeBytes: 3n, checksumSha256: filePublicationMetadata.checksum }
        );
        expect(upload).toMatchObject({
            status: {
                value: 'completed',
            },
            completedAt: now,
        });

        expect(applicationsRepository.updateReservedBytes.mock.calls[0]?.[1].value).toBe(9n);
        expect(applicationsRepository.updateUsedBytes.mock.calls[0]?.[1].value).toBe(20n);
        expect(events).toEqual(['begin', 'commit', 'begin', 'commit']);

        await expect(handler.execute(command)).resolves.toMatchObject({
            ok: true,
            value: { id: fileId },
        });
        expect(storage.prepareUpload).toHaveBeenCalledTimes(1);
        expect(storage.releaseUpload).toHaveBeenCalledTimes(1);
        expect(applicationsRepository.updateUsedBytes).toHaveBeenCalledTimes(1);
    });

    test.each([
        { status: 'created' as const },
        { partSign: 2 },
        { initialByte: '1' },
        { lastByte: '0' },
        { lastByte: '2' },
    ])('refuses incomplete chunk metadata (%o)', async (override) => {
        // ARRANGE
        const incomplete = createUploadSessionFileChunk({
            initialByte: '0',
            lastByte: '3',
            status: 'completed',
            ...override,
        });
        const { handler, storage } = createCompleteUploadSessionFixture(
            createUploadSession({ totalSizeBytes: '3' }, [incomplete])
        );
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toEqual(failure(UPLOAD_PARTS_INCOMPLETE));
        expect(storage.prepareUpload).not.toHaveBeenCalled();
    });

    test('validates part continuity across pages before preparing the merge', async () => {
        // ARRANGE
        const parts = Array.from({ length: 101 }, (_, index) =>
            createUploadSessionFileChunk({
                initialByte: BigInt(index),
                lastByte: BigInt(index + 1),
                partSign: index + 1,
                status: 'completed',
            })
        );
        const { handler, storage, uploadSessionFileChunksRepository, applicationsRepository } =
            createCompleteUploadSessionFixture(
                createUploadSession({ totalSizeBytes: '101' }, parts)
            );
        applicationsRepository.findByIdForUpdate.mockResolvedValue(
            createApplication({ id: applicationId, reservedBytes: 101n })
        );
        storage.prepareUpload.mockResolvedValue({
            sizeBytes: 101n,
            checksumSha256: filePublicationMetadata.checksum,
        });
        uploadSessionFileChunksRepository.getPartRange
            .mockResolvedValueOnce(parts.slice(0, 100))
            .mockResolvedValueOnce(parts.slice(100));

        // ACT
        const result = await handler.execute(command);

        // ASSERT
        expect(result.ok).toBe(true);
        expect(storage.prepareUpload).toHaveBeenCalledExactlyOnceWith(uploadId, 101);
    });

    test.each(['missing', 'short'] as const)('refuses %s staged bytes', async (scenario) => {
        // ARRANGE
        const { handler, storage, uploadSessionsRepository } = createCompleteUploadSessionFixture();
        if (scenario === 'missing') {
            storage.prepareUpload.mockRejectedValue(new StorageEngineUploadPartsMissingError());
        } else {
            storage.prepareUpload.mockResolvedValue({
                sizeBytes: 2n,
                checksumSha256: filePublicationMetadata.checksum,
            });
        }
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toEqual(failure(UPLOAD_PARTS_INCOMPLETE));
        expect(uploadSessionsRepository.update).not.toHaveBeenCalled();
        expect(storage.releaseUpload).not.toHaveBeenCalled();
    });

    test('propagates unexpected storage failures', async () => {
        // ARRANGE
        const { handler, storage } = createCompleteUploadSessionFixture();
        const error = new Error('Storage disconnected');
        storage.prepareUpload.mockRejectedValue(error);
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });

    test.each([
        { status: 'aborted' as const },
        { status: 'uploading' as const, expiresAt: now },
        { status: 'committing' as const },
        { status: 'completed' as const, filePublicationMetadata },
    ])(
        'refuses to complete a session that cannot publish or resolve a file (%o)',
        async (overrides) => {
            // ARRANGE
            const { handler, storage } = createCompleteUploadSessionFixture(
                createUploadSession(overrides)
            );
            // ACT
            const actual = handler.execute(command);

            // ASSERT
            await expect(actual).resolves.toEqual(failure(UPLOAD_CANNOT_BE_COMPLETED));
            expect(storage.releaseUpload).not.toHaveBeenCalled();
        }
    );

    test.each(['session', 'application', 'final session'] as const)(
        'returns not found when the %s is unavailable',
        async (missing) => {
            // ARRANGE
            const { handler, upload, uploadSessionsRepository, applicationsRepository, storage } =
                createCompleteUploadSessionFixture();
            switch (missing) {
                case 'session': {
                    uploadSessionsRepository.findByIdForUpdate.mockResolvedValueOnce(null);
                    break;
                }
                case 'application': {
                    applicationsRepository.findByIdForUpdate.mockResolvedValueOnce(null);
                    break;
                }
                case 'final session': {
                    uploadSessionsRepository.findByIdForUpdate
                        .mockResolvedValueOnce(upload)
                        .mockResolvedValueOnce(null);
                    break;
                }
            }
            // ACT
            const actual = handler.execute(command);

            // ASSERT
            await expect(actual).resolves.toEqual(failure(UPLOAD_SESSION_NOT_FOUND));
            expect(storage.releaseUpload).not.toHaveBeenCalled();
        }
    );

    test('does not publish without the reserved bytes', async () => {
        // ARRANGE
        const { handler, applicationsRepository, storage } = createCompleteUploadSessionFixture();
        applicationsRepository.findByIdForUpdate.mockResolvedValue(
            createApplication({ id: applicationId })
        );
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toThrow('Upload reservation is missing');
        expect(storage.releaseUpload).not.toHaveBeenCalled();
    });
});
