import type { FastifyInstance, FastifyRequest } from 'fastify';

import {
    BUFFER_FILE_UPLOAD_PARSE_AS,
    MAX_BUFFER_UPLOAD_SIZE,
    MAX_MULTIPART_BODY_SIZE,
} from '../../domain/constants/storage-engine/simple-file-upload.constants.ts';
import { BUFFER_UPLOAD_CONTENT_TYPES } from '../../domain/types/storage-engine/simple-file-upload/content-types.types.ts';
import { parseBinaryUpload } from './binary-upload.parser.ts';
import { parseMultipartUpload } from './multipart-upload.parser.ts';

export function parseMultipartUploadRequest(
    request: Pick<FastifyRequest, 'headers'>,
    payload: Buffer
) {
    return parseMultipartUpload(payload, request.headers['content-type'] ?? '');
}

export function registerSimpleUploadParser(fastify: FastifyInstance): void {
    // add parser for binary simple file uploads
    fastify.addContentTypeParser(
        BUFFER_UPLOAD_CONTENT_TYPES.BINARY,
        {
            parseAs: BUFFER_FILE_UPLOAD_PARSE_AS,
            bodyLimit: MAX_BUFFER_UPLOAD_SIZE,
        },
        async (_request: FastifyRequest, payload: Buffer) => parseBinaryUpload(payload)
    );

    // add parser for multipart simple file uploads
    fastify.addContentTypeParser(
        BUFFER_UPLOAD_CONTENT_TYPES.MULTIPART,
        {
            parseAs: BUFFER_FILE_UPLOAD_PARSE_AS,
            bodyLimit: MAX_MULTIPART_BODY_SIZE,
        },
        parseMultipartUploadRequest
    );
}
