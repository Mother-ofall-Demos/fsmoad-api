import { describe, expect, test, vi } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import { createUploadSession } from '../../../../../test/helpers/factories/upload-session.helper.ts';
import {
    applicationId,
    createCancelUploadSessionFixture,
    uploadSessionId,
} from '../../../../../test/helpers/fixtures/uploads/cancel-upload-session.helper.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { UPLOAD_SESSION_NOT_FOUND } from '../../../responses/upload-sessions.responses.ts';
import {
    COMPLETED_SESSION_COULD_NOT_BE_CANCELLED,
    UPLOAD_RESERVATION_MISSING,
} from './cancel-upload-session.result.ts';

const command = { applicationId, uploadSessionId };

describe('CancelUploadSessionHandler', () => {
    test.each(['created', 'uploading', 'expired', 'failed'] as const)(
        'aborts a %s session and releases its reservation before deleting staging',
        async (status) => {
            // ARRANGE
            const {
                handler,
                storage,
                upload,
                events,
                applicationsRepository,
                uploadSessionsRepository,
            } = createCancelUploadSessionFixture(
                createUploadSession({ totalSizeBytes: '3', status })
            );
            storage.deleteUploadParts.mockImplementation(async () => {
                expect(events).toEqual(['begin', 'commit']);
                expect(upload.status.value).toBe('aborted');
                expect(applicationsRepository.updateReservedBytes.mock.calls[0]?.[1].value).toBe(
                    9n
                );
            });

            // ACT
            const actual = handler.execute(command);

            // ASSERT
            await expect(actual).resolves.toEqual(success(null));

            expect(applicationsRepository.findByIdForUpdate.mock.calls[0]?.[0].value).toBe(
                applicationId
            );

            expect(
                uploadSessionsRepository.findByIdForUpdate.mock.calls[0]?.map((id) => id.value)
            ).toEqual([applicationId, uploadSessionId]);
            expect(uploadSessionsRepository.update).toHaveBeenCalledExactlyOnceWith(
                { applicationId: upload.applicationId },
                upload
            );
            expect(storage.deleteUploadParts).toHaveBeenCalledExactlyOnceWith(uploadSessionId);
            expect(applicationsRepository.updateUsedBytes).not.toHaveBeenCalled();
            expect(upload.completedAt).toBeNull();
        }
    );

    test('preserves bigint precision when releasing the entire reservation', async () => {
        // ARRANGE
        const { handler, applicationsRepository } =
            createCancelUploadSessionFixture(createUploadSession());
        applicationsRepository.findByIdForUpdate.mockResolvedValue(
            createApplication({ id: applicationId, reservedBytes: 9_007_199_254_740_995n })
        );

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toEqual(success(null));
        expect(applicationsRepository.updateReservedBytes.mock.calls[0]?.[1].value).toBe(0n);
    });

    test('repeats cleanup for an aborted session without releasing its reservation again', async () => {
        // ARRANGE
        const { handler, storage, applicationsRepository, uploadSessionsRepository } =
            createCancelUploadSessionFixture(createUploadSession({ status: 'aborted' }));

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toEqual(success(null));
        await expect(handler.execute(command)).resolves.toEqual(success(null));

        expect(storage.deleteUploadParts.mock.calls).toEqual([
            [uploadSessionId],
            [uploadSessionId],
        ]);
        expect(applicationsRepository.updateReservedBytes).not.toHaveBeenCalled();
        expect(uploadSessionsRepository.update).not.toHaveBeenCalled();
    });

    test.each(['application', 'session'] as const)(
        'returns not found for a missing %s without accessing storage',
        async (missing) => {
            // ARRANGE
            const { handler, storage, applicationsRepository, uploadSessionsRepository, events } =
                createCancelUploadSessionFixture();
            if (missing === 'application') {
                applicationsRepository.findByIdForUpdate.mockResolvedValue(null);
            } else {
                uploadSessionsRepository.findByIdForUpdate.mockResolvedValue(null);
            }

            // ACT
            const actual = handler.execute(command);

            // ASSERT
            await expect(actual).resolves.toEqual(failure(UPLOAD_SESSION_NOT_FOUND));

            expect(storage.deleteUploadParts).not.toHaveBeenCalled();
            expect(applicationsRepository.updateReservedBytes).not.toHaveBeenCalled();
            expect(uploadSessionsRepository.update).not.toHaveBeenCalled();
            expect(events).toEqual(['begin', 'rollback']);
        }
    );

    test.each(['committing', 'completed'] as const)(
        'preserves a %s upload and its staging',
        async (status) => {
            // ARRANGE
            const { handler, upload, storage, applicationsRepository, uploadSessionsRepository } =
                createCancelUploadSessionFixture(createUploadSession({ status }));

            // ACT
            const actual = handler.execute(command);

            // ASSERT
            await expect(actual).resolves.toEqual(
                failure(COMPLETED_SESSION_COULD_NOT_BE_CANCELLED)
            );

            expect(upload.status.value).toBe(status);
            expect(storage.deleteUploadParts).not.toHaveBeenCalled();
            expect(applicationsRepository.updateReservedBytes).not.toHaveBeenCalled();
            expect(uploadSessionsRepository.update).not.toHaveBeenCalled();
        }
    );

    test('returns a failure when the application reservation is missing', async () => {
        // ARRANGE
        const {
            handler,
            upload,
            storage,
            applicationsRepository,
            uploadSessionsRepository,
            events,
        } = createCancelUploadSessionFixture();
        applicationsRepository.findByIdForUpdate.mockResolvedValue(
            createApplication({ id: applicationId, reservedBytes: 2n })
        );

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toEqual(failure(UPLOAD_RESERVATION_MISSING));

        expect(events).toEqual(['begin', 'rollback']);
        expect(upload.status.value).toBe('created');
        expect(storage.deleteUploadParts).not.toHaveBeenCalled();
        expect(applicationsRepository.updateReservedBytes).not.toHaveBeenCalled();
        expect(uploadSessionsRepository.update).not.toHaveBeenCalled();
    });

    test.each(['session', 'reservation'] as const)(
        'preserves staged data when persisting the %s fails',
        async (failing) => {
            // ARRANGE
            const { handler, storage, applicationsRepository, uploadSessionsRepository, events } =
                createCancelUploadSessionFixture();
            const error = new Error('Database disconnected');
            if (failing === 'session') {
                uploadSessionsRepository.update.mockRejectedValueOnce(error);
            } else {
                applicationsRepository.updateReservedBytes.mockRejectedValueOnce(error);
            }

            // ACT
            const actual = handler.execute(command);

            // ASSERT
            await expect(actual).rejects.toBe(error);

            expect(storage.deleteUploadParts).not.toHaveBeenCalled();
            expect(events).toEqual(['begin', 'rollback']);
        }
    );

    test('preserves staged data when the transaction commit fails', async () => {
        // ARRANGE
        const { handler, dbTransaction, repositories, storage } =
            createCancelUploadSessionFixture();
        const error = new Error('Commit failed');
        vi.spyOn(dbTransaction, 'execute').mockImplementationOnce(async (operation) => {
            await operation(repositories);
            throw error;
        });

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(storage.deleteUploadParts).not.toHaveBeenCalled();
    });

    test('retries failed cleanup without releasing the reservation twice', async () => {
        // ARRANGE
        const {
            handler,
            storage,
            upload,
            events,
            applicationsRepository,
            uploadSessionsRepository,
        } = createCancelUploadSessionFixture();
        const error = new Error('Storage disconnected');
        storage.deleteUploadParts.mockRejectedValueOnce(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(upload.status.value).toBe('aborted');
        expect(events).toEqual(['begin', 'commit']);

        await expect(handler.execute(command)).resolves.toEqual(success(null));
        expect(storage.deleteUploadParts).toHaveBeenCalledTimes(2);
        expect(uploadSessionsRepository.update).toHaveBeenCalledTimes(1);
        expect(applicationsRepository.updateReservedBytes).toHaveBeenCalledTimes(1);
    });
});
