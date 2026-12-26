import { describe, expect, test } from 'vitest';

import {
    createUploadSession,
    createUploadSessionFileChunk,
    createUploadSessionRecord,
} from '../../../../../test/helpers/factories/upload-session.helper.ts';
import { createGetUploadCommittedOffsetFixture } from '../../../../../test/helpers/fixtures/uploads/handlers.helper.ts';
import { DomainError } from '../../../../domain/errors/domain.error.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { UPLOAD_SESSION_NOT_FOUND } from '../../../responses/upload-sessions.responses.ts';

describe('GetUploadCommittedOffsetHandler', () => {
    const { applicationId, id: uploadId } = createUploadSessionRecord();
    const command = { applicationId, uploadId };

    test('sums the committed offsets of the scoped session parts exactly', async () => {
        // ARRANGE
        const { handler, uploadSessionsRepository, uploadSessionFileChunksRepository } =
            createGetUploadCommittedOffsetFixture();
        const session = createUploadSession();
        uploadSessionsRepository.findById.mockResolvedValue(session);
        uploadSessionFileChunksRepository.getUploadPartsWithOffsetContent.mockResolvedValue([
            createUploadSessionFileChunk({
                uploadId,
                totalCommittedOffset: 9_007_199_254_740_993n,
            }),
            createUploadSessionFileChunk({
                uploadId,
                partSign: 2,
                totalCommittedOffset: 1n,
            }),
        ]);

        // ACT
        const actual = handler.execute({
            applicationId: applicationId.toUpperCase(),
            uploadId: uploadId.toUpperCase(),
        });

        // ASSERT
        await expect(actual).resolves.toEqual(
            success({
                uploadOffset: 9_007_199_254_740_994n,
                uploadLength: 9_007_199_254_740_995n,
            })
        );

        expect(
            uploadSessionFileChunksRepository.getUploadPartsWithOffsetContent
        ).toHaveBeenCalledExactlyOnceWith(session.id);
    });

    test('reports a zero offset when no part has committed bytes', async () => {
        // ARRANGE
        const { handler, uploadSessionsRepository, uploadSessionFileChunksRepository } =
            createGetUploadCommittedOffsetFixture();
        uploadSessionsRepository.findById.mockResolvedValue(createUploadSession());
        uploadSessionFileChunksRepository.getUploadPartsWithOffsetContent.mockResolvedValue([]);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toEqual(
            success({ uploadOffset: 0n, uploadLength: 9_007_199_254_740_995n })
        );
    });

    test('returns upload session not found without reading parts', async () => {
        // ARRANGE
        const { handler, uploadSessionsRepository, uploadSessionFileChunksRepository } =
            createGetUploadCommittedOffsetFixture();
        uploadSessionsRepository.findById.mockResolvedValue(null);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toEqual(failure(UPLOAD_SESSION_NOT_FOUND));
        expect(
            uploadSessionFileChunksRepository.getUploadPartsWithOffsetContent
        ).not.toHaveBeenCalled();
    });

    test.each(['applicationId', 'uploadId'] as const)(
        'rejects an invalid %s before querying the repositories',
        async (field) => {
            // ARRANGE
            const { handler, uploadSessionFileChunksRepository } =
                createGetUploadCommittedOffsetFixture();

            // ACT
            const actual = handler.execute({ ...command, [field]: 'invalid' });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);

            expect(
                uploadSessionFileChunksRepository.getUploadPartsWithOffsetContent
            ).not.toHaveBeenCalled();
        }
    );

    test('propagates upload session lookup errors', async () => {
        // ARRANGE
        const { handler, uploadSessionsRepository } = createGetUploadCommittedOffsetFixture();
        const error = new Error('Database unavailable');
        uploadSessionsRepository.findById.mockRejectedValue(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });

    test('propagates file chunk lookup errors', async () => {
        // ARRANGE
        const { handler, uploadSessionsRepository, uploadSessionFileChunksRepository } =
            createGetUploadCommittedOffsetFixture();
        const error = new Error('Database unavailable');
        uploadSessionsRepository.findById.mockResolvedValue(createUploadSession());
        uploadSessionFileChunksRepository.getUploadPartsWithOffsetContent.mockRejectedValue(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
