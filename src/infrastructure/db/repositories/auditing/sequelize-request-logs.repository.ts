import { Op, QueryTypes, UniqueConstraintError, type WhereOptions } from 'sequelize';

import type { RequestLog } from '../../../../domain/entities/auditing/request/log.entity.ts';
import { DomainError, EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { RequestLogAlreadyExistsError } from '../../../../domain/errors/request-log.errors.ts';
import type {
    RequestLogFilters,
    RequestLogsRepositoryPort,
} from '../../../../domain/ports/request-logs-repository.port.ts';
import {
    type RequestLogDTOData,
    type RequestLogRecord,
    RequestLogRecordSchema,
} from '../../../../domain/schemas/auditing/request.schema.ts';
import {
    type RequestLogStatisticsAggregation,
    RequestLogStatisticsAggregationSchema,
    type RequestLogStatisticsQuery,
    RequestLogStatisticsQuerySchema,
} from '../../../../domain/schemas/auditing/request-log-statistics.schema.ts';
import type {
    CursorPaginatedResult,
    CursorPaginationInput,
} from '../../../../domain/schemas/cursor-pagination.schema.ts';
import { createCursorPagination } from '../../../../domain/shared/cursor-pagination.ts';
import type { EntityMapper } from '../../../../domain/shared/entity.mapper.ts';
import { validateOrder } from '../../../../domain/shared/order.ts';
import { REQUEST_LOG_CONSTRAINTS } from '../../constraints/request-log.constraints.ts';
import type { RequestLogModel } from '../../models/request-log.sequelize.ts';
import type { DbTransactionContext } from '../../shared/db-transaction-context.ts';
import { foreignKeyConstraintField } from '../../shared/foreign-key-constraint.ts';
import { SequelizeCursorPaginationRepository } from '../../shared/sequelize-cursor-pagination.repository.ts';
import { REQUEST_LOGS_TABLE } from '../../tables.ts';
import { createRequestLogStatisticsQuery } from './request-log-statistics.query.ts';

type ApplicationId = NonNullable<RequestLog['applicationId']>;
type LogMapper = EntityMapper<RequestLog, RequestLogRecord, RequestLogDTOData>;

function applicationWhere(applicationId: ApplicationId) {
    return { applicationId: applicationId.value };
}

function assertLogScope(applicationId: ApplicationId, log: RequestLog): void {
    if (!log.applicationId?.equals(applicationId)) {
        throw new DomainError('Cannot insert a request log belonging to a different application');
    }
}

export class SequelizeRequestLogsRepository
    extends SequelizeCursorPaginationRepository<RequestLog, RequestLogRecord, [], ApplicationId>
    implements RequestLogsRepositoryPort
{
    protected override readonly cursorCreatedAtAttribute = 'timestamp' as const;

    constructor({
        requestLogModel,
        requestLogMapper,
        dbTransactionContext,
    }: {
        requestLogModel: typeof RequestLogModel;
        requestLogMapper: LogMapper;
        dbTransactionContext?: DbTransactionContext | null;
    }) {
        super(requestLogModel, requestLogMapper, 'id', dbTransactionContext?.transaction, {
            where: applicationWhere,
            assertEntity: assertLogScope,
        });
    }

    public async getStatisticsForAdmin(
        query: Required<RequestLogStatisticsQuery>
    ): Promise<RequestLogStatisticsAggregation> {
        RequestLogStatisticsQuerySchema.parse(query);
        const database = this.model.sequelize!;
        const tableName = this.model.getTableName();

        // Quotes a SQL identifier so table/schema names are safely escaped in the raw query.
        const quote = (identifier: string) =>
            database.getQueryInterface().quoteIdentifier(identifier, true);
        const table =
            typeof tableName === 'string'
                ? quote(tableName)
                : `${quote(tableName.schema)}.${quote(tableName.tableName)}`;

        const [row] = await database.query<{ statistics: RequestLogStatisticsAggregation }>(
            createRequestLogStatisticsQuery(table),
            {
                bind: {
                    dateFrom: query.dateFrom.toISOString(),
                    dateTo: query.dateTo.toISOString(),
                    interval: query.interval,
                },
                type: QueryTypes.SELECT,
                transaction: this.transaction,
            }
        );

        return RequestLogStatisticsAggregationSchema.parse(row?.statistics);
    }

    public override async getAll(
        applicationId: ApplicationId,
        input: CursorPaginationInput = {}
    ): Promise<CursorPaginatedResult<RequestLog>> {
        return this.getAllMatching(applicationWhere(applicationId), input);
    }

    public async getAllForAdmin(
        input: CursorPaginationInput = {},
        filters: RequestLogFilters = {}
    ): Promise<CursorPaginatedResult<RequestLog>> {
        const where: WhereOptions<RequestLogRecord> = {};
        const { qAction, method, endpoint, applicationId, dateFrom, dateTo } = filters;
        if (method !== undefined) where.method = method.value;
        if (endpoint !== undefined) where.endpoint = endpoint.value;
        if (applicationId !== undefined) where.applicationId = applicationId.value;

        const query = qAction?.trim();
        if (query) {
            const escapedQuery = query.replaceAll(/[\\%_]/g, String.raw`\$&`);
            where.action = { [Op.iLike]: `%${escapedQuery}%` };
        }

        if (dateFrom !== undefined || dateTo !== undefined) {
            where.timestamp = {
                ...(dateFrom !== undefined && { [Op.gte]: dateFrom }),
                ...(dateTo !== undefined && { [Op.lte]: dateTo }),
            };
        }

        return this.getAllMatching(where, input);
    }

    public async getAllByRequestIdForAdmin(
        requestId: RequestLog['requestId'],
        input: CursorPaginationInput = {}
    ): Promise<CursorPaginatedResult<RequestLog>> {
        return this.getAllMatching({ requestId: requestId.value }, input);
    }

    private async getAllMatching(
        where: WhereOptions<RequestLogRecord>,
        input: CursorPaginationInput
    ): Promise<CursorPaginatedResult<RequestLog>> {
        const pagination = createCursorPagination(input);
        const clauses = pagination.order ?? [{ field: 'timestamp', direction: 'DESC' as const }];
        validateOrder(clauses, RequestLogRecordSchema.omit({ details: true }).keyof().options);
        return this.findCursorPage(
            pagination,
            { where, include: [{ association: 'application', required: false }], order: clauses },
            (record) => this.mapper.toDomain(record)
        );
    }

    public override async findById(
        applicationId: ApplicationId,
        id: RequestLog['id']
    ): Promise<RequestLog | null> {
        return this.findOne({ id: id.value, applicationId: applicationId.value });
    }

    public async findByIdForAdmin(id: RequestLog['id']): Promise<RequestLog | null> {
        return this.findOne({ id: id.value });
    }

    private async findOne(where: {
        id: string;
        applicationId?: string;
    }): Promise<RequestLog | null> {
        const row = await this.model.findOne({
            where,
            include: [{ association: 'application', required: false }],
            transaction: this.transaction,
        });
        return row ? this.mapper.toDomain(row.get({ plain: true })) : null;
    }

    public override async insert(
        applicationId: ApplicationId,
        log: RequestLog
    ): Promise<RequestLog> {
        assertLogScope(applicationId, log);
        return this.insertLog(log);
    }

    public async insertForSystem(log: RequestLog): Promise<RequestLog> {
        return this.insertLog(log);
    }

    /** Audit records remain append-only even through the shared repository base. */
    public override async update(
        _applicationId: ApplicationId,
        _log: RequestLog
    ): Promise<RequestLog> {
        throw new DomainError('Request logs cannot be updated');
    }

    public override async delete(
        _applicationId: ApplicationId,
        _id: RequestLog['id']
    ): Promise<void> {
        throw new DomainError('Request logs cannot be deleted');
    }

    private async insertLog(log: RequestLog): Promise<RequestLog> {
        const record = this.mapper.toPersistence(log);
        try {
            const row = await this.model.create(record, {
                transaction: this.transaction,
            });
            await row.reload({
                include: [{ association: 'application', required: false }],
                transaction: this.transaction,
            });
            return this.mapper.toDomain(row.get({ plain: true }));
        } catch (error) {
            if (
                error instanceof UniqueConstraintError &&
                (Object.hasOwn(error.fields, 'id') ||
                    error.errors.some((item) => item.path === 'id'))
            ) {
                throw new RequestLogAlreadyExistsError();
            }
            if (
                foreignKeyConstraintField(error, REQUEST_LOGS_TABLE, {
                    applicationId: REQUEST_LOG_CONSTRAINTS.APPLICATION_ID_FOREIGN_KEY,
                }) === 'applicationId'
            ) {
                throw new EntityNotFoundError('Application', String(record.applicationId));
            }
            throw error;
        }
    }
}
