import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { ApplicationTokenDTO } from '../../../dtos/application-token/application-token.dto.ts';
import type { APPLICATION_TOKEN_NOT_FOUND } from '../../../responses/application-tokens.responses.ts';
import type {
    APPLICATION_NOT_FOUND,
    APPLICATION_SUSPENDED,
} from '../../../responses/applications.responses.ts';

export type AdminActionRevokeTokenByIdForApplicationByIdResult = Result<
    ApplicationTokenDTO,
    typeof APPLICATION_NOT_FOUND | typeof APPLICATION_SUSPENDED | typeof APPLICATION_TOKEN_NOT_FOUND
>;
