import { describe, expect, test } from 'vitest';

import {
    createUploadSession,
    createUploadSessionFileChunk,
    createUploadSessionRecord,
} from '../../../../../test/helpers/factories/upload-session.helper.ts';
import { createWorkspace } from '../../../../../test/helpers/factories/workspace.helper.ts';
import { createGetUploadSessionMetadataFixture } from '../../../../../test/helpers/fixtures/uploads/handlers.helper.ts';
import { DomainError } from '../../../../domain/errors/domain.error.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { toUploadSessionDTO } from '../../../dtos/upload-session/upload-session.dto.ts';
import { UPLOAD_SESSION_NOT_FOUND } from '../../../responses/upload-sessions.responses.ts';

describe('GetUploadSessionMetadataHandler', () => {
    const { applicationId, id: uploadId, workspaceId } = createUploadSessionRecord();
    const command = { applicationId, uploadId };

    test('looks up the normalized IDs and returns the DTO with workspace and chunks', async () => {
        // ARRANGE
        const { handler, uploadSessionsRepository } = createGetUploadSessionMetadataFixture();
        const workspace = createWorkspace({ id: workspaceId, applicationId });
        const lastChunkUploadedAt = new Date('2026-11-10T10:02:00.000Z');
        const chunk = createUploadSessionFileChunk({
            uploadId,
            status: 'completed',
            completedAt: lastChunkUploadedAt,
        });
        const session = createUploadSession(
            {
                workspace,
                status: 'uploading',
                lastChunkUploadedId: chunk.id.value,
                lastChunkUploadedAt,
            },
            [chunk]
        );
        uploadSessionsRepository.findByIdWithChunks.mockResolvedValue(session);

        // ACT
        const actual = handler.execute({
            applicationId: applicationId.toUpperCase(),
            uploadId: uploadId.toUpperCase(),
        });

        // ASSERT
        await expect(actual).resolves.toEqual(success(toUploadSessionDTO(session)));
    });

    test('returns upload session not found when the scoped lookup has no result', async () => {
        // ARRANGE
        const { handler, uploadSessionsRepository } = createGetUploadSessionMetadataFixture();
        uploadSessionsRepository.findByIdWithChunks.mockResolvedValue(null);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toEqual(failure(UPLOAD_SESSION_NOT_FOUND));
    });

    test.each(['applicationId', 'uploadId'] as const)(
        'rejects an invalid %s before querying the repository',
        async (field) => {
            // ARRANGE
            const { handler } = createGetUploadSessionMetadataFixture();

            // ACT
            const actual = handler.execute({ ...command, [field]: 'invalid' });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);
        }
    );

    test('propagates repository errors', async () => {
        // ARRANGE
        const { handler, uploadSessionsRepository } = createGetUploadSessionMetadataFixture();
        const error = new Error('Database unavailable');
        uploadSessionsRepository.findByIdWithChunks.mockRejectedValue(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
