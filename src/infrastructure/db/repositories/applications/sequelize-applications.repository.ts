import { literal, Op, UniqueConstraintError } from 'sequelize';

import type { Application } from '../../../../domain/entities/application/application.entity.ts';
import { ApplicationAlreadyExistsError } from '../../../../domain/errors/application.errors.ts';
import { DomainError, EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import type {
    ApplicationFilters,
    ApplicationsRepositoryPort,
} from '../../../../domain/ports/applications-repository.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import type {
    ApplicationDTOData,
    ApplicationRecord,
} from '../../../../domain/schemas/application/application.schema.ts';
import type {
    PaginatedResult,
    PaginationInput,
} from '../../../../domain/schemas/pagination.schema.ts';
import type { EntityMapper } from '../../../../domain/shared/entity.mapper.ts';
import { APPLICATION_STATUS } from '../../../../domain/types/application/status.type.ts';
import type { ApplicationModel } from '../../models/application.sequelize.ts';
import type { DbTransactionContext } from '../../shared/db-transaction-context.ts';
import { SequelizePagePaginationRepository } from '../../shared/sequelize-page-pagination.repository.ts';

export const ALLOCATED_QUOTA_BYTES_FIELD = 'allocatedQuotaBytes';

export class SequelizeApplicationsRepository
    extends SequelizePagePaginationRepository<Application, ApplicationRecord>
    implements ApplicationsRepositoryPort
{
    private readonly utcDateService: UtcDatePort;
    private readonly dbTransactionContext?: DbTransactionContext | null;

    constructor({
        applicationModel,
        applicationMapper,
        dbTransactionContext,
        utcDateService,
    }: {
        applicationModel: typeof ApplicationModel;
        applicationMapper: EntityMapper<Application, ApplicationRecord, ApplicationDTOData>;
        dbTransactionContext?: DbTransactionContext | null;
        utcDateService: UtcDatePort;
    }) {
        super(applicationModel, applicationMapper, 'id', dbTransactionContext?.transaction);
        this.utcDateService = utcDateService;
        this.dbTransactionContext = dbTransactionContext;
    }

    public async getAllocatedQuotaBytes(): Promise<bigint> {
        if (!this.dbTransactionContext?.active || !this.dbTransactionContext.storageLockAcquired) {
            throw new Error(
                'Quota allocation reads require an active transaction with the storage lock'
            );
        }
        // Aggregate every row in SQL: paginated listings would miss allocations. NUMERIC arithmetic
        // avoids BIGINT overflow across applications; returning TEXT avoids JavaScript Number rounding.
        // A lowered quota cannot free capacity still occupied by usage or active upload reservations.
        const row = await this.model.findOne({
            attributes: [
                [
                    literal(
                        `COALESCE(
                            SUM(
                                GREATEST(
                                    "${this.model.getAttributes().quotaBytes.field}"::numeric,
                                    "${this.model.getAttributes().usedBytes.field}"::numeric + "${this.model.getAttributes().reservedBytes.field}"::numeric
                                )
                            ),
                            0
                        )::text`
                    ),
                    ALLOCATED_QUOTA_BYTES_FIELD,
                ],
            ],
            transaction: this.transaction,
            rejectOnEmpty: true,
        });
        const total = row.get(ALLOCATED_QUOTA_BYTES_FIELD);
        if (typeof total !== 'string' || !/^\d+$/.test(total)) {
            throw new Error('Invalid allocated quota aggregate');
        }

        return BigInt(total);
    }

    /** Management listing includes all statuses unless an explicit filter is supplied. */
    public override async getAll(
        pagination: PaginationInput = {},
        filters: ApplicationFilters = {}
    ): Promise<PaginatedResult<Application>> {
        return this.findPage(
            pagination,
            { where: filters.status ? { status: filters.status.value } : {} },
            (record) => this.mapper.toDomain(record)
        );
    }

    public async findByIdForUpdate(id: Application['id']): Promise<Application | null> {
        if (!this.transaction) throw new Error('Application row locking requires a transaction');
        const row = await this.model.findByPk(id.value, {
            transaction: this.transaction,
            lock: this.transaction.LOCK.UPDATE,
        });
        return row ? this.mapper.toDomain(row.get({ plain: true })) : null;
    }

    public async updateUsedBytes(
        id: Application['id'],
        usedBytes: Application['usedBytes']
    ): Promise<void> {
        if (!this.transaction) throw new Error('Application usage updates require a transaction');
        const [updatedRows] = await this.model.update(
            { usedBytes: usedBytes.value.toString() },
            { where: { id: id.value }, transaction: this.transaction, silent: true }
        );
        if (updatedRows === 0) throw new EntityNotFoundError('Application', id.value);
    }

    public async updateReservedBytes(
        id: Application['id'],
        reservedBytes: Application['reservedBytes']
    ): Promise<void> {
        if (!this.transaction) {
            throw new Error('Application reservation updates require a transaction');
        }
        const [updatedRows] = await this.model.update(
            { reservedBytes: reservedBytes.value.toString() },
            { where: { id: id.value }, transaction: this.transaction, silent: true }
        );
        if (updatedRows === 0) throw new EntityNotFoundError('Application', id.value);
    }

    public override async insert(application: Application): Promise<Application> {
        if (application.usedBytes.value !== 0n || application.reservedBytes.value !== 0n) {
            throw new DomainError('New applications must have zero usage and reserved bytes');
        }
        return super.insert(application);
    }

    // The generic repository entry point must never write a stale status or quota.
    public override update(application: Application): Promise<Application> {
        return this.updateName(application);
    }

    public updateName(application: Application): Promise<Application> {
        return this.updateField(application, { name: application.name.value });
    }

    public updateStatus(application: Application): Promise<Application> {
        return this.updateField(application, { status: application.status.value });
    }

    public updateQuota(application: Application): Promise<Application> {
        return this.updateField(application, {
            quotaBytes: application.quotaBytes.value.toString(),
        });
    }

    private async updateField(
        application: Application,
        field:
            | Pick<ApplicationRecord, 'name'>
            | Pick<ApplicationRecord, 'status'>
            | Pick<ApplicationRecord, 'quotaBytes'>
    ): Promise<Application> {
        try {
            const [, rows] = await this.model.update(
                { ...field, updatedAt: application.updatedAt },
                {
                    where: { id: application.id.value },
                    transaction: this.transaction,
                    silent: true,
                    returning: true,
                }
            );
            const row = rows[0];
            if (!row) throw new EntityNotFoundError('Application', application.id.value);
            return this.mapper.toDomain(row.get({ plain: true }));
        } catch (error) {
            throw this.mapWriteError(error);
        }
    }

    public override async delete(id: Application['id']): Promise<void> {
        const [updatedRows] = await this.model.update(
            { status: APPLICATION_STATUS.DELETED, updatedAt: this.utcDateService.now() },
            {
                where: { id: id.value, status: { [Op.ne]: APPLICATION_STATUS.DELETED } },
                transaction: this.transaction,
                silent: true,
            }
        );
        // Repeated deletion preserves the first deletion timestamp and all accounting.
        if (updatedRows === 0 && !(await this.findById(id))) {
            throw new EntityNotFoundError('Application', id.value);
        }
    }

    protected override mapWriteError(error: unknown): unknown {
        if (
            error instanceof UniqueConstraintError &&
            ('id' in error.fields || error.errors.some((item) => item.path === 'id'))
        ) {
            return new ApplicationAlreadyExistsError();
        }
        return error;
    }
}
