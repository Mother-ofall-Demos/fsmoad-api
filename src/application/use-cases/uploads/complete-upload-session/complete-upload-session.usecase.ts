import type { CompleteUploadSessionCommand } from './complete-upload-session.command.ts';
import type { CompleteUploadSessionResult } from './complete-upload-session.result.ts';

export interface CompleteUploadSessionUseCase {
    execute(command: CompleteUploadSessionCommand): Promise<CompleteUploadSessionResult>;
}
