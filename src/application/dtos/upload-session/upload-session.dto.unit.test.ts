import { describe, expect, test } from 'vitest';

import {
    createUploadSession,
    createUploadSessionFileChunk,
} from '../../../../test/helpers/factories/upload-session.helper.ts';
import { createWorkspace } from '../../../../test/helpers/factories/workspace.helper.ts';
import { toWorkspaceDTO } from '../workspace/workspace.dto.ts';
import { toUploadSessionFileChunkDTO } from './file-chunk.dto.ts';
import { toUploadSessionDTO } from './upload-session.dto.ts';

describe('toUploadSessionDTO', () => {
    test('serializes a new session and its exact total size', () => {
        // ARRANGE
        const session = createUploadSession();
        // ACT
        const actual = toUploadSessionDTO(session);

        // ASSERT
        expect(actual).toEqual({
            id: session.id.value,
            workspace: null,
            name: 'example-file',
            namespace: 'documents',
            mimeType: 'application/pdf',
            extension: 'pdf',
            totalSizeBytes: '9007199254740995',
            metadata: { tags: ['one', 2], nested: { active: true } },
            status: 'created',
            lastChunkUploaded: null,
            createdAt: '2026-11-10T10:00:00.000Z',
            lastChunkUploadedAt: null,
            completedAt: null,
            expiresAt: '2026-11-17T10:00:00.000Z',
            fileChunks: [],
        });
    });

    test('projects the workspace and loaded chunks and serializes progress timestamps', () => {
        // ARRANGE
        const workspace = createWorkspace();
        const lastChunkUploadedAt = new Date('2026-11-10T10:02:00.000Z');
        const chunk = createUploadSessionFileChunk({
            status: 'completed',
            completedAt: lastChunkUploadedAt,
        });
        const session = createUploadSession(
            {
                applicationId: workspace.applicationId.value,
                workspaceId: workspace.id.value,
                workspace,
                lastChunkUploadedId: chunk.id.value,
                lastChunkUploadedAt,
                completedAt: new Date('2026-11-10T10:03:00.000Z'),
                status: 'completed',
            },
            [chunk]
        );

        // ACT
        const dto = toUploadSessionDTO(session);
        // ASSERT
        expect(dto.workspace).toEqual(toWorkspaceDTO(workspace));
        expect(dto).toMatchObject({
            status: 'completed',
            lastChunkUploaded: toUploadSessionFileChunkDTO(chunk),
            lastChunkUploadedAt: '2026-11-10T10:02:00.000Z',
            completedAt: '2026-11-10T10:03:00.000Z',
            fileChunks: [toUploadSessionFileChunkDTO(chunk)],
        });
        expect(dto).not.toHaveProperty('lastChunkUploadedId');
    });
});
