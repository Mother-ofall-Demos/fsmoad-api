import {
    FILE_CONTENT_EMBEDDED_HEADERS,
    FILE_CONTENT_FSMOAD_HEADERS,
} from '../../domain/constants/storage-engine/file-content.constants.ts';

// Fastify Swagger wraps each JSON Schema here in an OpenAPI Header Object.
export const FileContentResponseHeadersSchema = {
    [FILE_CONTENT_EMBEDDED_HEADERS.CONTENT_LENGTH]: {
        type: 'string',
        pattern: String.raw`^\d+$`,
        description: 'Size of the response content in bytes',
    },
    [FILE_CONTENT_EMBEDDED_HEADERS.CONTENT_DISPOSITION]: {
        type: 'string',
        description: 'Disposition with the percent-encoded UTF-8 filename',
    },
    [FILE_CONTENT_EMBEDDED_HEADERS.X_CONTENT_TYPE_OPTIONS]: {
        type: 'string',
        description: 'MIME sniffing policy',
    },
    [FILE_CONTENT_EMBEDDED_HEADERS.CACHE_CONTROL]: {
        type: 'string',
        description: 'Download cache policy',
    },
    [FILE_CONTENT_FSMOAD_HEADERS.FILE_MIME_TYPE]: {
        type: 'string',
        description: 'Stored file MIME type',
    },
    [FILE_CONTENT_FSMOAD_HEADERS.FILE_EXTENSION]: {
        type: 'string',
        description: 'Stored file extension',
    },
    [FILE_CONTENT_FSMOAD_HEADERS.FILE_NAME]: {
        type: 'string',
        description: 'Filename without extension',
    },
    [FILE_CONTENT_FSMOAD_HEADERS.FULL_FILE_NAME]: {
        type: 'string',
        description: 'Filename with extension',
    },
};
