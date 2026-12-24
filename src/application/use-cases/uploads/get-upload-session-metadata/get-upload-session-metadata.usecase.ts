import type { GetUploadSessionMetadataCommand } from './get-upload-session-metadata.command.ts';
import type { GetUploadSessionMetadataResult } from './get-upload-session-metadata.result.ts';

export interface GetUploadSessionMetadataUseCase {
    execute(command: GetUploadSessionMetadataCommand): Promise<GetUploadSessionMetadataResult>;
}
