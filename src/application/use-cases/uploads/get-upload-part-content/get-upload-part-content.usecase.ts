import type { GetUploadPartContentCommand } from './get-upload-part-content.command.ts';
import type { GetUploadPartContentResult } from './get-upload-part-content.result.ts';

export interface GetUploadPartContentUseCase {
    execute(command: GetUploadPartContentCommand): Promise<GetUploadPartContentResult>;
}
