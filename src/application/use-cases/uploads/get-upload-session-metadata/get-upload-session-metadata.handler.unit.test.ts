import { describe, expect, test } from 'vitest';

import {
    createUploadSession,
    createUploadSessionFileChunk,
    createUploadSessionRecord,
} from '../../../../../test/helpers/factories/upload-session.helper.ts';
import { createWorkspace } from '../../../../../test/helpers/factories/workspace.helper.ts';
import { createGetUploadSessionMetadataFixture } from '../../../../../test/helpers/fixtures/uploads/handlers.helper.ts';
import { DomainError } from '../../../../domain/errors/domain.error.ts';
import { createPaginatedResult } from '../../../../domain/shared/pagination.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { toUploadSessionFileChunkDTO } from '../../../dtos/upload-session/file-chunk.dto.ts';
import { toUploadSessionDTO } from '../../../dtos/upload-session/upload-session.dto.ts';
import { UPLOAD_SESSION_NOT_FOUND } from '../../../responses/upload-sessions.responses.ts';

describe('GetUploadSessionMetadataHandler', () => {
    const { applicationId, id: uploadId, workspaceId } = createUploadSessionRecord();
    const command = { applicationId, uploadId };

    test('looks up the normalized IDs and returns the DTO with workspace and chunks', async () => {
        // ARRANGE
        const { handler, uploadSessionsRepository, uploadSessionFileChunksRepository } =
            createGetUploadSessionMetadataFixture();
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
        uploadSessionsRepository.findById.mockResolvedValue(session);
        uploadSessionFileChunksRepository.getAll.mockResolvedValue(
            createPaginatedResult([chunk], 1, { page: 1, limit: 100 })
        );

        // ACT
        const actual = handler.execute({
            applicationId: applicationId.toUpperCase(),
            uploadId: uploadId.toUpperCase(),
        });

        // ASSERT
        await expect(actual).resolves.toEqual(success(toUploadSessionDTO(session)));
    });

    test('loads the last uploaded part even when it is on another page', async () => {
        // ARRANGE
        const { handler, uploadSessionsRepository, uploadSessionFileChunksRepository } =
            createGetUploadSessionMetadataFixture();
        const last = createUploadSessionFileChunk({ uploadId, status: 'completed' });
        const session = createUploadSession({ lastChunkUploadedId: last.id.value });
        uploadSessionsRepository.findById.mockResolvedValue(session);
        uploadSessionFileChunksRepository.getAll.mockResolvedValue(
            createPaginatedResult([], 1, { page: 2, limit: 100 })
        );
        uploadSessionFileChunksRepository.findById.mockResolvedValue(last);

        // ACT
        const result = await handler.execute({ ...command, page: 2 });

        // ASSERT
        expect(result).toMatchObject({
            ok: true,
            value: {
                fileChunks: [],
                lastChunkUploaded: { id: last.id.value },
                partsPagination: { page: 2, totalRecords: 1, hasNext: false },
            },
        });
        expect(uploadSessionFileChunksRepository.findById).toHaveBeenCalledExactlyOnceWith(
            session.id,
            last.id
        );
    });

    test('combines stored progress with missing parts and skips reads for pages beyond the file', async () => {
        // ARRANGE
        const { handler, uploadSessionsRepository, uploadSessionFileChunksRepository } =
            createGetUploadSessionMetadataFixture();
        const session = createUploadSession({ partsOnDemand: true, totalSizeBytes: '529530881' });
        const committed = createUploadSessionFileChunk({
            uploadId,
            partSign: 101,
            initialByte: '524288000',
            lastByte: '529530880',
            status: 'completed',
        });
        uploadSessionsRepository.findById.mockResolvedValue(session);
        uploadSessionFileChunksRepository.getPartRange.mockResolvedValue([committed]);

        // ACT
        const page = await handler.execute({ ...command, page: 2 });
        const beyond = await handler.execute({ ...command, page: 3 });

        // ASSERT
        expect(page).toMatchObject({
            ok: true,
            value: {
                fileChunks: [
                    toUploadSessionFileChunkDTO(committed),
                    {
                        partSign: 102,
                        initialByte: '529530880',
                        lastByte: '529530881',
                        status: 'created',
                    },
                ],
                partsPagination: { page: 2, totalRecords: 102 },
            },
        });
        expect(beyond).toMatchObject({ ok: true, value: { fileChunks: [] } });
        expect(uploadSessionFileChunksRepository.getPartRange).toHaveBeenCalledExactlyOnceWith(
            session.id,
            101,
            100
        );
    });

    test('returns an empty session without looking up a last uploaded part', async () => {
        // ARRANGE
        const { handler, uploadSessionsRepository, uploadSessionFileChunksRepository } =
            createGetUploadSessionMetadataFixture();
        const session = createUploadSession({ totalSizeBytes: '0' });
        uploadSessionsRepository.findById.mockResolvedValue(session);
        uploadSessionFileChunksRepository.getAll.mockResolvedValue(
            createPaginatedResult([], 0, { page: 1, limit: 100 })
        );

        // ACT
        const result = await handler.execute(command);

        // ASSERT
        expect(result).toEqual(success(toUploadSessionDTO(session)));
        expect(uploadSessionFileChunksRepository.findById).not.toHaveBeenCalled();
    });

    test('returns upload session not found when the scoped lookup has no result', async () => {
        // ARRANGE
        const { handler, uploadSessionsRepository } = createGetUploadSessionMetadataFixture();
        uploadSessionsRepository.findById.mockResolvedValue(null);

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
        uploadSessionsRepository.findById.mockRejectedValue(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
