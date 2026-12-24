// Persisted database names, including unique indexes. Keep existing values stable for migration replay.
export const UPLOAD_SESSION_CONSTRAINTS = {
    PRIMARY_KEY: 'upload_sessions_pkey',
    WORKSPACE_NAMESPACE_NAME_UNIQUE: 'uploadSessionsWorkspaceNamespaceNameUnique',
    WORKSPACE_APPLICATION_FOREIGN_KEY: 'uploadSessionsWorkspaceApplicationForeignKey',
    NAME_VALID: 'uploadSessionsNameValid',
    NAMESPACE_LENGTH: 'uploadSessionsNamespaceLength',
    MIME_TYPE_VALID: 'uploadSessionsMimeTypeValid',
    EXTENSION_VALID: 'uploadSessionsExtensionValid',
    SEARCH_TERM_NOT_EMPTY: 'uploadSessionsSearchTermNotEmpty',
    METADATA_OBJECT: 'uploadSessionsMetadataObject',
    TOTAL_SIZE_BYTES_VALID: 'uploadSessionsTotalSizeBytesValid',
    STATUS_VALID: 'uploadSessionsStatusValid',
    LAST_CHUNK_UPLOADED_ID_FOREIGN_KEY: 'uploadSessionsLastChunkUploadedIdForeignKey',
} as const;

export const UPLOAD_SESSION_INDEXES = {
    APPLICATION_WORKSPACE_INDEX: 'uploadSessionsApplicationWorkspaceIndex',
} as const;
