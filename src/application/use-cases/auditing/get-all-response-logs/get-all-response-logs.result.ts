import type { CursorPaginatedResult } from '../../../../domain/schemas/cursor-pagination.schema.ts';
import type { ResponseLogDTO } from '../../../dtos/auditing/response-log.dto.ts';

export type GetAllResponseLogsResult = CursorPaginatedResult<ResponseLogDTO>;
