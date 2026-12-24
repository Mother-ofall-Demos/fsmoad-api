import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { RequestLogDTO } from '../../../dtos/auditing/request-log.dto.ts';
import { LOG_RECORD_NOT_FOUND } from '../../../responses/auditing.responses.ts';

export type GetRequestLogByIdResult = Result<RequestLogDTO, typeof LOG_RECORD_NOT_FOUND>;
