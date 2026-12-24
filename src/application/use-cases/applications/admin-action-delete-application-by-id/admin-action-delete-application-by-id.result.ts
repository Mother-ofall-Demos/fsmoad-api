import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { APPLICATION_NOT_FOUND } from '../../../responses/applications.responses.ts';

export type AdminActionDeleteApplicationByIdResult = Result<null, typeof APPLICATION_NOT_FOUND>;
