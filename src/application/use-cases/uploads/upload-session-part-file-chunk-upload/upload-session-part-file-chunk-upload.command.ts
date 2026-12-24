export interface UploadSessionPartFileChunkUploadCommand {
    applicationId: string;
    uploadSessionId: string;
    partNumber?: number;
    partId?: string;
    partOffset?: bigint;
    /** Complete contents of the part's inclusive-start, exclusive-end byte range. */
    chunkData: Buffer;
    retryFailureAttempt?: boolean;
}
