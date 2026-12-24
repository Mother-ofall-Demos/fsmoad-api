import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { UploadSessionDTO } from '../../../dtos/upload-session/upload-session.dto.ts';
import type { UPLOAD_SESSION_NOT_FOUND } from '../../../responses/upload-sessions.responses.ts';

export type GetUploadSessionMetadataResult = Result<
    UploadSessionDTO,
    typeof UPLOAD_SESSION_NOT_FOUND
>;
