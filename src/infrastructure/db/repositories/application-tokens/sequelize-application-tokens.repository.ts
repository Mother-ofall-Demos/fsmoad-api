import { UniqueConstraintError } from 'sequelize';

import type { ApplicationToken } from '../../../../domain/entities/application/application-token.entity.ts';
import {
    ApplicationTokenAlreadyExistsError,
    ApplicationTokenKeyPrefixAlreadyExistsError,
} from '../../../../domain/errors/application-token.errors.ts';
import { DomainError, EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import type { ApplicationTokensRepositoryPort } from '../../../../domain/ports/application-tokens-repository.port.ts';
import {
    type ApplicationTokenDTOData,
    ApplicationTokenDTOSchema,
    type ApplicationTokenRecord,
} from '../../../../domain/schemas/application/application-token.schema.ts';
import type {
    PaginatedResult,
    PaginationInput,
} from '../../../../domain/schemas/pagination.schema.ts';
import type { EntityMapper } from '../../../../domain/shared/entity.mapper.ts';
import { validateOrder } from '../../../../domain/shared/order.ts';
import { createPagination } from '../../../../domain/shared/pagination.ts';
import type { KeyPrefix } from '../../../../domain/value-objects/application/key-prefix.vo.ts';
import { APPLICATION_TOKEN_CONSTRAINTS } from '../../constraints/application-token.constraints.ts';
import type { ApplicationTokenModel } from '../../models/application-token.sequelize.ts';
import type { DbTransactionContext } from '../../shared/db-transaction-context.ts';
import { foreignKeyConstraintField } from '../../shared/foreign-key-constraint.ts';
import { SequelizePagePaginationRepository } from '../../shared/sequelize-page-pagination.repository.ts';
import { APPLICATION_TOKENS_TABLE } from '../../tables.ts';

type ApplicationId = ApplicationToken['applicationId'];
type TokenMapper = EntityMapper<ApplicationToken, ApplicationTokenRecord, ApplicationTokenDTOData>;

function applicationWhere(applicationId: ApplicationId) {
    return { applicationId: applicationId.value };
}

function assertTokenScope(applicationId: ApplicationId, token: ApplicationToken): void {
    if (!token.applicationId.equals(applicationId))
        throw new DomainError('Application token belongs to a different application');
}

export class SequelizeApplicationTokensRepository
    extends SequelizePagePaginationRepository<
        ApplicationToken,
        ApplicationTokenRecord,
        [],
        ApplicationId
    >
    implements ApplicationTokensRepositoryPort
{
    constructor({
        applicationTokenModel,
        applicationTokenMapper,
        dbTransactionContext,
    }: {
        applicationTokenModel: typeof ApplicationTokenModel;
        applicationTokenMapper: TokenMapper;
        dbTransactionContext?: DbTransactionContext | null;
    }) {
        super(
            applicationTokenModel,
            applicationTokenMapper,
            'id',
            dbTransactionContext?.transaction,
            {
                where: applicationWhere,
                assertEntity: assertTokenScope,
            }
        );
    }

    public override async getAll(
        applicationId: ApplicationId,
        input: PaginationInput = {}
    ): Promise<PaginatedResult<ApplicationToken>> {
        return this.getAllMatching(applicationWhere(applicationId), input);
    }

    public async getAllForAdmin(
        input: PaginationInput = {}
    ): Promise<PaginatedResult<ApplicationToken>> {
        return this.getAllMatching({}, input);
    }

    private async getAllMatching(
        where: { applicationId?: string },
        input: PaginationInput
    ): Promise<PaginatedResult<ApplicationToken>> {
        const pagination = createPagination(input);
        const clauses = pagination.order ?? [{ field: 'id', direction: 'ASC' as const }];
        validateOrder(
            clauses,
            ApplicationTokenDTOSchema.omit({ application: true }).keyof().options
        );
        return this.findPage(
            pagination,
            { where, include: [{ association: 'application', required: true }] },
            (record) => this.mapper.toDomain(record)
        );
    }

    public override async findById(
        applicationId: ApplicationId,
        id: ApplicationToken['id']
    ): Promise<ApplicationToken | null> {
        const row = await this.model.findOne({
            where: { id: id.value, applicationId: applicationId.value },
            include: [{ association: 'application', required: true }],
            transaction: this.transaction,
        });
        return row ? this.mapper.toDomain(row.get({ plain: true })) : null;
    }

    public async findByKeyPrefix(keyPrefix: KeyPrefix): Promise<ApplicationToken | null> {
        const row = await this.model.findOne({
            where: { keyPrefix: keyPrefix.value },
            include: [{ association: 'application', required: true }],
            transaction: this.transaction,
        });
        return row ? this.mapper.toDomain(row.get({ plain: true })) : null;
    }

    public override async insert(
        applicationId: ApplicationId,
        token: ApplicationToken
    ): Promise<ApplicationToken> {
        assertTokenScope(applicationId, token);
        try {
            const row = await this.model.create(this.mapper.toPersistence(token), {
                transaction: this.transaction,
            });
            await row.reload({
                include: [{ association: 'application', required: true }],
                transaction: this.transaction,
            });
            return this.mapper.toDomain(row.get({ plain: true }));
        } catch (error) {
            throw this.mapTokenWriteError(error, applicationId);
        }
    }

    public override async update(
        applicationId: ApplicationId,
        token: ApplicationToken
    ): Promise<ApplicationToken> {
        assertTokenScope(applicationId, token);
        const record = this.mapper.toPersistence(token);
        try {
            const [, rows] = await this.model.update(
                {
                    name: record.name,
                    expiresAt: record.expiresAt,
                    revokedAt: record.revokedAt,
                    lastUsedAt: record.lastUsedAt,
                },
                {
                    where: { id: record.id, applicationId: applicationId.value },
                    transaction: this.transaction,
                    silent: true,
                    returning: true,
                }
            );
            const row = rows[0];
            if (!row) throw new EntityNotFoundError('ApplicationToken', record.id);
            await row.reload({
                include: [{ association: 'application', required: true }],
                transaction: this.transaction,
            });
            return this.mapper.toDomain(row.get({ plain: true }));
        } catch (error) {
            throw this.mapTokenWriteError(error, applicationId);
        }
    }

    public override async delete(
        applicationId: ApplicationId,
        id: ApplicationToken['id']
    ): Promise<void> {
        const count = await this.model.destroy({
            where: { id: id.value, applicationId: applicationId.value },
            transaction: this.transaction,
        });
        if (count === 0) throw new EntityNotFoundError('ApplicationToken', id.value);
    }

    private mapTokenWriteError(error: unknown, applicationId: ApplicationId): unknown {
        if (error instanceof UniqueConstraintError) {
            const fields = new Set([
                ...Object.keys(error.fields),
                ...error.errors.map(({ path }) => path),
            ]);
            if (fields.has('id')) return new ApplicationTokenAlreadyExistsError();
            if (fields.has('keyPrefix')) return new ApplicationTokenKeyPrefixAlreadyExistsError();
        }
        if (
            foreignKeyConstraintField(error, APPLICATION_TOKENS_TABLE, {
                applicationId: APPLICATION_TOKEN_CONSTRAINTS.APPLICATION_ID_FOREIGN_KEY,
            }) === 'applicationId'
        ) {
            return new EntityNotFoundError('Application', applicationId.value);
        }
        return error;
    }
}
