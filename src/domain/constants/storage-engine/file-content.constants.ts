import { FILE_CONTENT_DISPOSITION } from '../../types/storage-engine/file-content-disposition.types.ts';

export const FILE_CONTENT_EMBEDDED_HEADERS = {
    CONTENT_TYPE: 'Content-Type',
    CONTENT_LENGTH: 'Content-Length',
    CONTENT_DISPOSITION: 'Content-Disposition',
    X_CONTENT_TYPE_OPTIONS: 'X-Content-Type-Options',
    CACHE_CONTROL: 'Cache-Control',
} as const;

export const FILE_CONTENT_FSMOAD_HEADERS_PREFIX = 'X-FSMOAD-';

export const FILE_CONTENT_FSMOAD_HEADERS = {
    FILE_MIME_TYPE: `${FILE_CONTENT_FSMOAD_HEADERS_PREFIX}File-Mime-Type`,
    FILE_EXTENSION: `${FILE_CONTENT_FSMOAD_HEADERS_PREFIX}File-Extension`,
    FILE_NAME: `${FILE_CONTENT_FSMOAD_HEADERS_PREFIX}File-Name`,
    FULL_FILE_NAME: `${FILE_CONTENT_FSMOAD_HEADERS_PREFIX}Full-File-Name`,
} as const;

export const FILE_CONTENT_DISPOSITION_DEFAULT_VALUE = FILE_CONTENT_DISPOSITION.ATTACHMENT;
export const FILE_CONTENT_FIXED_PART = "; filename*=UTF-8''";
export const FILE_X_CONTENT_TYPE_OPTIONS_DEFAULT_VALUE = 'nosniff';
export const FILE_CONTENT_DEFAULT_CACHE_CONTROL = 'private, no-store';
export const FILE_CONTENT_BYTE_RANGE_MIME_TYPE = 'application/octet-stream';
export const FILE_CONTENT_RANGE_HEADER = 'range';
