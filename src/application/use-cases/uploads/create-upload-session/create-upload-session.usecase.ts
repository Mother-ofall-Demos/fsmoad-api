import type { CreateUploadSessionCommand } from './create-upload-session.command.ts';
import type { CreateUploadSessionResult } from './create-upload-session.result.ts';

export interface CreateUploadSessionUseCase {
    execute(command: CreateUploadSessionCommand): Promise<CreateUploadSessionResult>;
}
