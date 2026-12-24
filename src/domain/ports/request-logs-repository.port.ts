import type { RequestLog } from '../entities/auditing/request/log.entity.ts';
import type {
    RequestLogStatisticsAggregation,
    RequestLogStatisticsQuery,
} from '../schemas/auditing/request-log-statistics.schema.ts';
import type {
    CursorPaginatedResult,
    CursorPaginationInput,
} from '../schemas/cursor-pagination.schema.ts';
import type { CursorPaginationRepositoryPort } from './cursor-pagination-repository.port.ts';

type ApplicationId = NonNullable<RequestLog['applicationId']>;

export interface RequestLogFilters {
    /** Case-insensitive substring of the request action. */
    qAction?: string;
    method?: RequestLog['method'];
    endpoint?: RequestLog['endpoint'];
    applicationId?: ApplicationId;
    /** Inclusive timestamp bounds. */
    dateFrom?: Date;
    dateTo?: Date;
}

/** Audit records are inserted and read; application code cannot update or delete them. */
export interface RequestLogsRepositoryPort extends Pick<
    CursorPaginationRepositoryPort<RequestLog, [], ApplicationId>,
    'getAll' | 'findById' | 'insert'
> {
    /** Global aggregation over [dateFrom, dateTo), with UTC calendar buckets. */
    getStatisticsForAdmin(
        query: Required<RequestLogStatisticsQuery>
    ): Promise<RequestLogStatisticsAggregation>;
    getAll(
        applicationId: ApplicationId,
        pagination?: CursorPaginationInput
    ): Promise<CursorPaginatedResult<RequestLog>>;
    getAllForAdmin(
        pagination?: CursorPaginationInput,
        filters?: RequestLogFilters
    ): Promise<CursorPaginatedResult<RequestLog>>;
    getAllByRequestIdForAdmin(
        requestId: RequestLog['requestId'],
        pagination?: CursorPaginationInput
    ): Promise<CursorPaginatedResult<RequestLog>>;
    findById(applicationId: ApplicationId, id: RequestLog['id']): Promise<RequestLog | null>;
    findByIdForAdmin(id: RequestLog['id']): Promise<RequestLog | null>;
    insert(applicationId: ApplicationId, log: RequestLog): Promise<RequestLog>;
    /** System auditing also records public, administrator and rejected requests without an owner. */
    insertForSystem(log: RequestLog): Promise<RequestLog>;
}
