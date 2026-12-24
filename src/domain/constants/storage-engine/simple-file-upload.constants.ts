export const MAX_BUFFER_UPLOAD_SIZE = 5 * 1024 * 1024;
export const MAX_MULTIPART_OVERHEAD_SIZE = 64 * 1024;
export const MAX_MULTIPART_BODY_SIZE = MAX_BUFFER_UPLOAD_SIZE + MAX_MULTIPART_OVERHEAD_SIZE;
export const MULTIPART_FILE_FIELD_NAME = 'file';
export const MAX_SIMPLE_UPLOAD_UPLOADED_FILES = 1;
export const BUSBOY_FIELDS = 3;
export const BUSBOY_PARTS = BUSBOY_FIELDS + MAX_SIMPLE_UPLOAD_UPLOADED_FILES;
export const BUSBOY_HEADER_PAIRS = 32;
export const BUSBOY_HEADER_SIZE = 16 * 1024;
export const BUFFER_FILE_UPLOAD_PARSE_AS = 'buffer';

export const SIMPLE_UPLOAD_HEADERS = {
    WORKSPACE_ID: 'x-fsmoad-workspace-id',
    NAME: 'x-fsmoad-name',
    NAMESPACE: 'x-fsmoad-namespace',
    MIME_TYPE: 'x-fsmoad-mime-type',
} as const;
