import type { CancelUploadSessionCommand } from './cancel-upload-session.command.ts';
import type { CancelUploadSessionResult } from './cancel-upload-session.result.ts';

export interface CancelUploadSessionUseCase {
    execute(command: CancelUploadSessionCommand): Promise<CancelUploadSessionResult>;
}
