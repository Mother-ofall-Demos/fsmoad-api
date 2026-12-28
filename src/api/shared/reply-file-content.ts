import type { FastifyReply } from 'fastify';

import type { WORKSPACE_NOT_FOUND } from '../../application/responses/workspaces.responses.ts';
import type { FileContentResult } from '../../application/shared/read-file-content.ts';
import type { FILE_NAME_AMBIGUOUS } from '../../application/use-cases/files/get-file-content-by-workspace-slug/get-file-content-by-workspace-slug.result.ts';
import type { FileContentRangeRequest } from '../../domain/types/storage-engine/file-content-byte-range.types.ts';
import { toFileContentResponseHeaders } from './file-content-headers.ts';
import { replyFromResult } from './respond.ts';

export function selectFileContentRange(
    range: FileContentRangeRequest | undefined,
    offset: bigint | undefined
): FileContentRangeRequest | undefined {
    if (range) return range;
    return offset === undefined ? undefined : { initialByte: offset };
}

export function replyFileContent(
    reply: FastifyReply,
    result: FileContentResult<typeof WORKSPACE_NOT_FOUND | typeof FILE_NAME_AMBIGUOUS>
) {
    if (!result.ok && 'sizeBytes' in result) {
        reply
            .header('Accept-Ranges', 'bytes')
            .header('Content-Range', `bytes */${result.sizeBytes}`);
    }

    return replyFromResult({
        reply,
        result,
        successStatusCode: result.ok && result.value.byteRange ? 206 : 200,
        failureMap: {
            file_content_byte_range_invalid: {
                body: {
                    error: true,
                    message: 'The requested range is invalid, unsatisfiable or exceeds 5 MiB.',
                },
                statusCode: 416,
            },
            file_content_byte_range_required: {
                body: {
                    error: true,
                    message: 'A byte range is required for files larger than 5 MiB.',
                },
                statusCode: 416,
            },
            workspace_not_found: {
                body: { error: true, message: 'Workspace not found' },
                statusCode: 404,
            },
            file_not_found: {
                body: { error: true, message: 'File not found' },
                statusCode: 404,
            },
            file_name_ambiguous: {
                body: {
                    error: true,
                    message: 'Multiple files match this filename. Specify a namespace.',
                },
                statusCode: 409,
            },
            insufficient_file_bytes: {
                body: { error: true, message: 'Insufficient file bytes' },
                statusCode: 507,
            },
        },
        mapSuccess: ({ fileBuffer, headers, byteRange }) => {
            reply.headers(toFileContentResponseHeaders(headers)).header('Accept-Ranges', 'bytes');
            if (byteRange) {
                const { initialByte, lastByte, totalSize } = byteRange;
                reply.header('Content-Range', `bytes ${initialByte}-${lastByte}/${totalSize}`);
            }
            return fileBuffer;
        },
    });
}
