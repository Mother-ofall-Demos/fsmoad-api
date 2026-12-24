import type { UploadSimpleFileCommand } from './upload-simple-file.command.ts';
import type { UploadSimpleFileResult } from './upload-simple-file.result.ts';

export interface UploadSimpleFileUseCase {
    execute(command: UploadSimpleFileCommand): Promise<UploadSimpleFileResult>;
}
