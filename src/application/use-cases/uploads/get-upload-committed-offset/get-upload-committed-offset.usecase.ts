import type { GetUploadCommittedOffsetCommand } from './get-upload-committed-offset.command.ts';
import type { GetUploadCommittedOffsetResult } from './get-upload-committed-offset.result.ts';

export interface GetUploadCommittedOffsetUseCase {
    execute(command: GetUploadCommittedOffsetCommand): Promise<GetUploadCommittedOffsetResult>;
}
