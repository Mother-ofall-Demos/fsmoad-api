import type { CursorPaginationInput } from '../../../../domain/schemas/cursor-pagination.schema.ts';

interface GetAllRequestLogsFilters {
    qAction?: string;
    method?: string;
    endpoint?: string;
    applicationId?: string;
    dateFrom?: Date;
    dateTo?: Date;
}

export interface GetAllRequestLogsCommand {
    pagination: CursorPaginationInput;
    filters?: GetAllRequestLogsFilters;
}
