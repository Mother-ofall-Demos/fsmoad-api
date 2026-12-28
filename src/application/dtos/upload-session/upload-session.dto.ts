import type { UploadSession } from '../../../domain/entities/upload-session/session.entity.ts';
import type { PaginatedResult } from '../../../domain/schemas/pagination.schema.ts';
import {
    type UploadSessionDTOData,
    UploadSessionDTOSchema,
} from '../../../domain/schemas/upload-session/upload-session.schema.ts';
import { toWorkspaceDTO } from '../workspace/workspace.dto.ts';
import { toUploadSessionFileChunkDTO } from './file-chunk.dto.ts';

export type UploadSessionDTO = UploadSessionDTOData;

export function toUploadSessionDTO(
    session: UploadSession,
    parts?: PaginatedResult<UploadSession['fileChunks'][number]>,
    lastChunkUploaded = session.lastChunkUploaded
): UploadSessionDTO {
    const { workspace } = session;

    return UploadSessionDTOSchema.parse({
        id: session.id.value,
        workspace: workspace === null ? null : toWorkspaceDTO(workspace),
        name: session.name.value,
        namespace: session.namespace.value,
        mimeType: session.mimeType.value,
        extension: session.extension.value,
        totalSizeBytes: session.totalSizeBytes.value.toString(),
        metadata: session.metadata.value,
        status: session.status.value,
        lastChunkUploaded:
            lastChunkUploaded === null ? null : toUploadSessionFileChunkDTO(lastChunkUploaded),
        createdAt: session.createdAt.toISOString(),
        lastChunkUploadedAt: session.lastChunkUploadedAt?.toISOString() ?? null,
        completedAt: session.completedAt?.toISOString() ?? null,
        expiresAt: session.expiresAt.toISOString(),
        fileChunks: (parts?.data ?? session.fileChunks).map((chunk) =>
            toUploadSessionFileChunkDTO(chunk)
        ),
        ...(parts && (parts.pagination.totalPages > 1 || parts.pagination.page > 1)
            ? { partsPagination: parts.pagination }
            : {}),
    });
}
