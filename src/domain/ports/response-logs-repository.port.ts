import type { ResponseLog } from '../entities/auditing/response/log.entity.ts';
import type {
    ResponseLogStatisticsAggregation,
    ResponseLogStatisticsQuery,
} from '../schemas/auditing/response-log-statistics.schema.ts';
import type {
    CursorPaginatedResult,
    CursorPaginationInput,
} from '../schemas/cursor-pagination.schema.ts';
import type { CursorPaginationRepositoryPort } from './cursor-pagination-repository.port.ts';

type ApplicationId = NonNullable<ResponseLog['applicationId']>;

export interface ResponseLogFilters {
    /** Case-insensitive substring of the response message. */
    qMessage?: string;
    method?: ResponseLog['method'];
    endpoint?: ResponseLog['endpoint'];
    applicationId?: ApplicationId;
    workspaceId?: NonNullable<ResponseLog['workspaceId']>;
    fileId?: NonNullable<ResponseLog['fileId']>;
    level?: ResponseLog['level'];
    statusCode?: ResponseLog['statusCode'];
    /** Inclusive timestamp bounds. */
    dateFrom?: Date;
    dateTo?: Date;
}

/** Audit records are inserted and read; callers verify application or administrator authority. */
export interface ResponseLogsRepositoryPort extends Pick<
    CursorPaginationRepositoryPort<ResponseLog, [], ApplicationId>,
    'getAll' | 'findById' | 'insert'
> {
    /** Global aggregation over [dateFrom, dateTo). */
    getStatisticsForAdmin(
        query: Required<ResponseLogStatisticsQuery>
    ): Promise<ResponseLogStatisticsAggregation>;
    getAll(
        applicationId: ApplicationId,
        pagination?: CursorPaginationInput
    ): Promise<CursorPaginatedResult<ResponseLog>>;
    getAllForAdmin(
        pagination?: CursorPaginationInput,
        filters?: ResponseLogFilters
    ): Promise<CursorPaginatedResult<ResponseLog>>;
    getAllByRequestIdForAdmin(
        requestId: ResponseLog['requestId'],
        pagination?: CursorPaginationInput
    ): Promise<CursorPaginatedResult<ResponseLog>>;
    findById(applicationId: ApplicationId, id: ResponseLog['id']): Promise<ResponseLog | null>;
    findByIdForAdmin(id: ResponseLog['id']): Promise<ResponseLog | null>;
    insert(applicationId: ApplicationId, log: ResponseLog): Promise<ResponseLog>;
    /** Allows system responses with no application, such as authentication failures. */
    insertForAdmin(log: ResponseLog): Promise<ResponseLog>;
}
