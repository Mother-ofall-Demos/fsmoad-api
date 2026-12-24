import type { CursorPaginatedResult } from '../../../../domain/schemas/cursor-pagination.schema.ts';
import type { RequestLogDTO } from '../../../dtos/auditing/request-log.dto.ts';

export type GetAllRequestLogsResult = CursorPaginatedResult<RequestLogDTO>;
