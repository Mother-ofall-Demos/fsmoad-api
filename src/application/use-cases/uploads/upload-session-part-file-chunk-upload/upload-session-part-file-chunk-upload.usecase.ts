import type { UploadSessionPartFileChunkUploadCommand } from './upload-session-part-file-chunk-upload.command.ts';
import type { UploadSessionPartFileChunkUploadResult } from './upload-session-part-file-chunk-upload.result.ts';

export interface UploadSessionPartFileChunkUploadUseCase {
    execute(
        command: UploadSessionPartFileChunkUploadCommand
    ): Promise<UploadSessionPartFileChunkUploadResult>;
}
