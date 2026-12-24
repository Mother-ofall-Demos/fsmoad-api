import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { ApplicationTokenDTO } from '../../../dtos/application-token/application-token.dto.ts';
import type {
    APPLICATION_NOT_FOUND,
    APPLICATION_SUSPENDED,
} from '../../../responses/applications.responses.ts';

interface AdminActionCreateTokenForApplicationByIdSuccessResult {
    details: ApplicationTokenDTO;
    token: string;
}

export type AdminActionCreateTokenForApplicationByIdResult = Result<
    AdminActionCreateTokenForApplicationByIdSuccessResult,
    typeof APPLICATION_NOT_FOUND | typeof APPLICATION_SUSPENDED
>;
