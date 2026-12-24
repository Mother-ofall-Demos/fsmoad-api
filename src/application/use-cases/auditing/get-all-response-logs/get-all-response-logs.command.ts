import type { CursorPaginationInput } from '../../../../domain/schemas/cursor-pagination.schema.ts';
import type { ResponseLevel } from '../../../../domain/types/auditing/response/response-level.type.ts';

interface GetAllResponseLogsFilters {
    qMessage?: string;
    method?: string;
    endpoint?: string;
    applicationId?: string;
    workspaceId?: string;
    fileId?: string;
    level?: ResponseLevel;
    statusCode?: number;
    dateFrom?: Date;
    dateTo?: Date;
}

export interface GetAllResponseLogsCommand {
    pagination: CursorPaginationInput;
    filters?: GetAllResponseLogsFilters;
}
