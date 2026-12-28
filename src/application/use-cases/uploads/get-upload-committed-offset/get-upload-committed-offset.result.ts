import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { UPLOAD_SESSION_NOT_FOUND } from '../../../responses/upload-sessions.responses.ts';

interface GetUploadCommittedOffsetSuccessResult {
    uploadOffset: bigint;
    uploadCommittedBytes: bigint;
    uploadLength: bigint;
}

export type GetUploadCommittedOffsetResult = Result<
    GetUploadCommittedOffsetSuccessResult,
    typeof UPLOAD_SESSION_NOT_FOUND
>;
