import { Op, QueryTypes, UniqueConstraintError, type WhereOptions } from 'sequelize';

import type { ResponseLog } from '../../../../domain/entities/auditing/response/log.entity.ts';
import { DomainError, EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { ResponseLogAlreadyExistsError } from '../../../../domain/errors/response-log.errors.ts';
import type {
    ResponseLogFilters,
    ResponseLogsRepositoryPort,
} from '../../../../domain/ports/response-logs-repository.port.ts';
import {
    type ResponseLogDTOData,
    type ResponseLogRecord,
    ResponseLogRecordSchema,
} from '../../../../domain/schemas/auditing/response.schema.ts';
import {
    type ResponseLogStatisticsAggregation,
    ResponseLogStatisticsAggregationSchema,
    type ResponseLogStatisticsQuery,
    ResponseLogStatisticsQuerySchema,
} from '../../../../domain/schemas/auditing/response-log-statistics.schema.ts';
import type {
    CursorPaginatedResult,
    CursorPaginationInput,
} from '../../../../domain/schemas/cursor-pagination.schema.ts';
import { createCursorPagination } from '../../../../domain/shared/cursor-pagination.ts';
import type { EntityMapper } from '../../../../domain/shared/entity.mapper.ts';
import { validateOrder } from '../../../../domain/shared/order.ts';
import { RESPONSE_LOG_CONSTRAINTS } from '../../constraints/response-log.constraints.ts';
import type { ResponseLogModel } from '../../models/response-log.sequelize.ts';
import type { DbTransactionContext } from '../../shared/db-transaction-context.ts';
import {
    foreignKeyConstraintField,
    foreignKeyConstraintName,
} from '../../shared/foreign-key-constraint.ts';
import { SequelizeCursorPaginationRepository } from '../../shared/sequelize-cursor-pagination.repository.ts';
import { RESPONSE_LOGS_TABLE } from '../../tables.ts';
import { createResponseLogStatisticsQuery } from './response-log-statistics.query.ts';

type ApplicationId = NonNullable<ResponseLog['applicationId']>;
type LogMapper = EntityMapper<ResponseLog, ResponseLogRecord, ResponseLogDTOData>;

const relations = [
    { association: 'application', required: false },
    { association: 'workspace', required: false },
    {
        association: 'file',
        required: false,
        include: [{ association: 'workspace', required: false }],
    },
];
const ownershipConstraints = new Set<string>([
    RESPONSE_LOG_CONSTRAINTS.WORKSPACE_APPLICATION_FOREIGN_KEY,
    RESPONSE_LOG_CONSTRAINTS.FILE_APPLICATION_FOREIGN_KEY,
]);

function applicationWhere(applicationId: ApplicationId) {
    return { applicationId: applicationId.value };
}

function assertLogScope(applicationId: ApplicationId, log: ResponseLog): void {
    if (!log.applicationId?.equals(applicationId)) {
        throw new DomainError('Cannot insert a response log belonging to a different application');
    }
}

export class SequelizeResponseLogsRepository
    extends SequelizeCursorPaginationRepository<ResponseLog, ResponseLogRecord, [], ApplicationId>
    implements ResponseLogsRepositoryPort
{
    protected override readonly cursorCreatedAtAttribute = 'timestamp' as const;

    constructor({
        responseLogModel,
        responseLogMapper,
        dbTransactionContext,
    }: {
        responseLogModel: typeof ResponseLogModel;
        responseLogMapper: LogMapper;
        dbTransactionContext?: DbTransactionContext | null;
    }) {
        super(responseLogModel, responseLogMapper, 'id', dbTransactionContext?.transaction, {
            where: applicationWhere,
            assertEntity: assertLogScope,
        });
    }

    public async getStatisticsForAdmin(
        query: Required<ResponseLogStatisticsQuery>
    ): Promise<ResponseLogStatisticsAggregation> {
        ResponseLogStatisticsQuerySchema.parse(query);
        const database = this.model.sequelize!;
        const tableName = this.model.getTableName();
        const quote = (identifier: string) =>
            database.getQueryInterface().quoteIdentifier(identifier, true);
        const table =
            typeof tableName === 'string'
                ? quote(tableName)
                : `${quote(tableName.schema)}.${quote(tableName.tableName)}`;
        const [row] = await database.query<{ statistics: ResponseLogStatisticsAggregation }>(
            createResponseLogStatisticsQuery(table),
            {
                bind: {
                    dateFrom: query.dateFrom.toISOString(),
                    dateTo: query.dateTo.toISOString(),
                },
                type: QueryTypes.SELECT,
                transaction: this.transaction,
            }
        );
        return ResponseLogStatisticsAggregationSchema.parse(row?.statistics);
    }

    public override async getAll(
        applicationId: ApplicationId,
        input: CursorPaginationInput = {}
    ): Promise<CursorPaginatedResult<ResponseLog>> {
        return this.getAllMatching(applicationWhere(applicationId), input);
    }

    public async getAllForAdmin(
        input: CursorPaginationInput = {},
        filters: ResponseLogFilters = {}
    ): Promise<CursorPaginatedResult<ResponseLog>> {
        const where: WhereOptions<ResponseLogRecord> = {};
        if (filters.method !== undefined) where.method = filters.method.value;
        if (filters.endpoint !== undefined) where.endpoint = filters.endpoint.value;
        if (filters.applicationId !== undefined) where.applicationId = filters.applicationId.value;
        if (filters.workspaceId !== undefined) where.workspaceId = filters.workspaceId.value;
        if (filters.fileId !== undefined) where.fileId = filters.fileId.value;
        if (filters.level !== undefined) where.level = filters.level.value;
        if (filters.statusCode !== undefined) where.statusCode = filters.statusCode.value;

        const query = filters.qMessage?.trim();
        if (query) {
            const escapedQuery = query.replaceAll(/[\\%_]/g, String.raw`\$&`);
            where.message = { [Op.iLike]: `%${escapedQuery}%` };
        }

        const { dateFrom, dateTo } = filters;
        if (dateFrom !== undefined || dateTo !== undefined) {
            where.timestamp = {
                ...(dateFrom !== undefined && { [Op.gte]: dateFrom }),
                ...(dateTo !== undefined && { [Op.lte]: dateTo }),
            };
        }

        return this.getAllMatching(where, input);
    }

    public async getAllByRequestIdForAdmin(
        requestId: ResponseLog['requestId'],
        input: CursorPaginationInput = {}
    ): Promise<CursorPaginatedResult<ResponseLog>> {
        return this.getAllMatching({ requestId: requestId.value }, input);
    }

    private async getAllMatching(
        where: WhereOptions<ResponseLogRecord>,
        input: CursorPaginationInput
    ): Promise<CursorPaginatedResult<ResponseLog>> {
        const pagination = createCursorPagination(input);
        const clauses = pagination.order ?? [{ field: 'timestamp', direction: 'DESC' as const }];
        validateOrder(clauses, ResponseLogRecordSchema.keyof().options);
        return this.findCursorPage(
            pagination,
            { where, include: relations, order: clauses },
            (record) => this.mapper.toDomain(record)
        );
    }

    public override async findById(
        applicationId: ApplicationId,
        id: ResponseLog['id']
    ): Promise<ResponseLog | null> {
        return this.findOne({ id: id.value, applicationId: applicationId.value });
    }

    public async findByIdForAdmin(id: ResponseLog['id']): Promise<ResponseLog | null> {
        return this.findOne({ id: id.value });
    }

    private async findOne(where: {
        id: string;
        applicationId?: string;
    }): Promise<ResponseLog | null> {
        const row = await this.model.findOne({
            where,
            include: relations,
            transaction: this.transaction,
        });
        return row ? this.mapper.toDomain(row.get({ plain: true })) : null;
    }

    public override async insert(
        applicationId: ApplicationId,
        log: ResponseLog
    ): Promise<ResponseLog> {
        assertLogScope(applicationId, log);
        return this.insertLog(log);
    }

    public async insertForAdmin(log: ResponseLog): Promise<ResponseLog> {
        return this.insertLog(log);
    }

    /** Audit records remain append-only even through the shared repository base. */
    public override async update(
        _applicationId: ApplicationId,
        _log: ResponseLog
    ): Promise<ResponseLog> {
        throw new DomainError('Response logs cannot be updated');
    }

    public override async delete(
        _applicationId: ApplicationId,
        _id: ResponseLog['id']
    ): Promise<void> {
        throw new DomainError('Response logs cannot be deleted');
    }

    private async insertLog(log: ResponseLog): Promise<ResponseLog> {
        const record = this.mapper.toPersistence(log);
        try {
            const row = await this.model.create(record, { transaction: this.transaction });
            await row.reload({ include: relations, transaction: this.transaction });
            return this.mapper.toDomain(row.get({ plain: true }));
        } catch (error) {
            if (
                error instanceof UniqueConstraintError &&
                (Object.hasOwn(error.fields, 'id') ||
                    error.errors.some((item) => item.path === 'id'))
            ) {
                throw new ResponseLogAlreadyExistsError();
            }
            if (
                ownershipConstraints.has(foreignKeyConstraintName(error, RESPONSE_LOGS_TABLE) ?? '')
            ) {
                throw new DomainError(
                    'Response log references a different application or workspace'
                );
            }
            const field = foreignKeyConstraintField(error, RESPONSE_LOGS_TABLE, {
                applicationId: RESPONSE_LOG_CONSTRAINTS.APPLICATION_ID_FOREIGN_KEY,
                workspaceId: RESPONSE_LOG_CONSTRAINTS.WORKSPACE_ID_FOREIGN_KEY,
                fileId: RESPONSE_LOG_CONSTRAINTS.FILE_ID_FOREIGN_KEY,
            });
            if (field !== undefined) {
                const entityNames = {
                    applicationId: 'Application',
                    workspaceId: 'Workspace',
                    fileId: 'File',
                };
                throw new EntityNotFoundError(entityNames[field], String(record[field]));
            }
            throw error;
        }
    }
}
