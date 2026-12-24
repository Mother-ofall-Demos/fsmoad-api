import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { APPLICATION_TOKEN_NOT_FOUND } from '../../../responses/application-tokens.responses.ts';
import type {
    APPLICATION_NOT_FOUND,
    APPLICATION_SUSPENDED,
} from '../../../responses/applications.responses.ts';

export type AdminActionDeleteTokenByIdForApplicationByIdResult = Result<
    null,
    typeof APPLICATION_NOT_FOUND | typeof APPLICATION_SUSPENDED | typeof APPLICATION_TOKEN_NOT_FOUND
>;
