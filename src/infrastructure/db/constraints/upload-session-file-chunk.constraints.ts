// Persisted database names, including unique indexes. Keep existing values stable for migration replay.
export const UPLOAD_SESSION_FILE_CHUNK_CONSTRAINTS = {
    UPLOAD_ID_ID_UNIQUE: 'uploadSessionFileChunksUploadIdIdUnique',
    UPLOAD_ID_PART_SIGN_UNIQUE: 'uploadSessionFileChunksUploadIdPartSignUnique',
    OBJECT_ID_UNIQUE: 'uploadSessionFileChunksObjectIdUnique',
    PART_SIGN_VALID: 'uploadSessionFileChunksPartSignValid',
    INITIAL_BYTE_VALID: 'uploadSessionFileChunksInitialByteValid',
    LAST_BYTE_VALID: 'uploadSessionFileChunksLastByteValid',
    STATUS_VALID: 'uploadSessionFileChunksStatusValid',
    TOTAL_COMMITTED_OFFSET_VALID: 'uploadSessionFileChunksTotalCommittedOffsetValid',
    OBJECT_ID_VALID: 'uploadSessionFileChunksObjectIdValid',
} as const;
