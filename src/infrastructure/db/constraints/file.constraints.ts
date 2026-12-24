// Persisted database names, including unique indexes. Keep existing values stable for migration replay.
export const FILE_CONSTRAINTS = {
    PRIMARY_KEY: 'filesPrimaryKey',
    WORKSPACE_NAMESPACE_NAME_UNIQUE: 'filesWorkspaceNamespaceNameUnique',
    WORKSPACE_APPLICATION_FOREIGN_KEY: 'filesWorkspaceApplicationForeignKey',
    NAME_VALID: 'filesNameValid',
    NAMESPACE_LENGTH: 'filesNamespaceLength',
    MIME_TYPE_VALID: 'filesMimeTypeValid',
    EXTENSION_VALID: 'filesExtensionValid',
    SEARCH_TERM_NOT_EMPTY: 'filesSearchTermNotEmpty',
    CHECKSUM_VALID: 'filesChecksumValid',
    METADATA_OBJECT: 'filesMetadataObject',
    SIZE_BYTES_VALID: 'filesSizeBytesValid',
    ROW_VERSION_VALID: 'filesRowVersionValid',
    STATUS_VALID: 'filesStatusValid',
    OBJECT_ID_UNIQUE: 'filesObjectIdUnique',
    ID_APPLICATION_ID_UNIQUE: 'filesIdApplicationIdUnique',
} as const;

export const FILE_INDEXES = {
    APPLICATION_WORKSPACE_INDEX: 'filesApplicationWorkspaceIndex',
} as const;
