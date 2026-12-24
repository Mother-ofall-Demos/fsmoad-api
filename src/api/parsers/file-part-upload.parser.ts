import type { FastifyInstance, FastifyRequest } from 'fastify';

import {
    BUFFER_FILE_UPLOAD_PARSE_AS,
    MAX_BUFFER_UPLOAD_SIZE,
} from '../../domain/constants/storage-engine/simple-file-upload.constants.ts';
import { BUFFER_UPLOAD_CONTENT_TYPES } from '../../domain/types/storage-engine/simple-file-upload/content-types.types.ts';
import { parseBinaryUpload } from './binary-upload.parser.ts';

export function registerFilePartUploadParser(fastify: FastifyInstance) {
    // add parser for binary simple file uploads
    fastify.addContentTypeParser(
        BUFFER_UPLOAD_CONTENT_TYPES.BINARY,
        {
            parseAs: BUFFER_FILE_UPLOAD_PARSE_AS,
            bodyLimit: MAX_BUFFER_UPLOAD_SIZE,
        },
        async (_request: FastifyRequest, payload: Buffer) => parseBinaryUpload(payload)
    );
}
