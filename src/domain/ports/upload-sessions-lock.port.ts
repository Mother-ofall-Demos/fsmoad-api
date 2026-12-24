/**
 * The contract is maximum one lock per upload session at a time.
 */
export interface UploadSessionsLockPort {
    reserve(uploadId: string): Promise<boolean>;
    release(uploadId: string): Promise<void>;
}
