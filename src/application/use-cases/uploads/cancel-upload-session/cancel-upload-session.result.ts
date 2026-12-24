import type { Result } from '../../../../domain/shared/result.shared.ts';
import { UPLOAD_SESSION_NOT_FOUND } from '../../../responses/upload-sessions.responses.ts';

export const COMPLETED_SESSION_COULD_NOT_BE_CANCELLED = 'completed_session_could_not_be_cancelled';
export const UPLOAD_RESERVATION_MISSING = 'upload_reservation_missing';

export type CancelUploadSessionResult = Result<
    null,
    | typeof UPLOAD_SESSION_NOT_FOUND
    | typeof COMPLETED_SESSION_COULD_NOT_BE_CANCELLED
    | typeof UPLOAD_RESERVATION_MISSING
>;
