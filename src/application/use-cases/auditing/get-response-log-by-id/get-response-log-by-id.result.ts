import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { ResponseLogDTO } from '../../../dtos/auditing/response-log.dto.ts';
import { LOG_RECORD_NOT_FOUND } from '../../../responses/auditing.responses.ts';

export type GetResponseLogByIdResult = Result<ResponseLogDTO, typeof LOG_RECORD_NOT_FOUND>;
