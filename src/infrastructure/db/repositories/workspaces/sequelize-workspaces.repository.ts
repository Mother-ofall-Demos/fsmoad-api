import { type Transaction, UniqueConstraintError } from 'sequelize';

import type { Workspace } from '../../../../domain/entities/workspace/workspace.entity.ts';
import { DomainError, EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import {
    WorkspaceAlreadyExistsError,
    WorkspaceNameAlreadyExistsError,
    WorkspaceSlugAlreadyExistsError,
} from '../../../../domain/errors/workspace.errors.ts';
import type { WorkspacesRepositoryPort } from '../../../../domain/ports/workspaces-repository.port.ts';
import {
    type WorkspaceDTOData,
    type WorkspaceRecord,
} from '../../../../domain/schemas/workspace/workspace.schema.ts';
import type { EntityMapper } from '../../../../domain/shared/entity.mapper.ts';
import { WORKSPACE_CONSTRAINTS } from '../../constraints/workspace.constraints.ts';
import type { WorkspaceModel } from '../../models/workspace.sequelize.ts';
import type { DbTransactionContext } from '../../shared/db-transaction-context.ts';
import { foreignKeyConstraintField } from '../../shared/foreign-key-constraint.ts';
import { SequelizePagePaginationRepository } from '../../shared/sequelize-page-pagination.repository.ts';
import { WORKSPACES_TABLE } from '../../tables.ts';

type ApplicationId = Workspace['applicationId'];
type WorkspaceMapper = EntityMapper<Workspace, WorkspaceRecord, WorkspaceDTOData>;

function assertWorkspaceScope(applicationId: ApplicationId, workspace: Workspace): void {
    if (!workspace.applicationId.equals(applicationId))
        throw new DomainError('Workspace belongs to a different application');
}

export class SequelizeWorkspacesRepository
    extends SequelizePagePaginationRepository<Workspace, WorkspaceRecord, [], ApplicationId>
    implements WorkspacesRepositoryPort
{
    constructor({
        workspaceModel,
        workspaceMapper,
        dbTransactionContext,
    }: {
        workspaceModel: typeof WorkspaceModel;
        workspaceMapper: WorkspaceMapper;
        dbTransactionContext?: DbTransactionContext | null;
    }) {
        super(workspaceModel, workspaceMapper, 'id', dbTransactionContext?.transaction, {
            where: (applicationId) => ({ applicationId: applicationId.value }),
            assertEntity: assertWorkspaceScope,
        });
    }

    async listAll(applicationId: ApplicationId): Promise<Workspace[]> {
        const rows = await this.model.findAll({
            where: { applicationId: applicationId.value },
            order: [['id', 'ASC']],
            transaction: this.transaction,
        });
        return rows.map((row) => this.mapper.toDomain(row.get({ plain: true })));
    }

    async findByIdForUpdate(
        applicationId: ApplicationId,
        id: Workspace['id']
    ): Promise<Workspace | null> {
        if (!this.transaction) throw new Error('Workspace row locking requires a transaction');

        const row = await this.model.findOne({
            where: { id: id.value, applicationId: applicationId.value },
            transaction: this.transaction,
            lock: this.transaction.LOCK.UPDATE,
        });
        return row ? this.mapper.toDomain(row.get({ plain: true })) : null;
    }

    async getBySlug(
        applicationId: ApplicationId,
        slug: Workspace['slug']
    ): Promise<Workspace | null> {
        const row = await this.model.findOne({
            where: { applicationId: applicationId.value, slug: slug.value },
            transaction: this.transaction,
        });

        return row ? this.mapper.toDomain(row.get({ plain: true })) : null;
    }

    async existsBySlug(applicationId: ApplicationId, slug: Workspace['slug']): Promise<boolean> {
        const row = await this.model.findOne({
            attributes: ['id'],
            where: { applicationId: applicationId.value, slug: slug.value },
            transaction: this.transaction,
        });
        return row !== null;
    }

    async existsByName(applicationId: ApplicationId, name: Workspace['name']): Promise<boolean> {
        const row = await this.model.findOne({
            attributes: ['id'],
            where: { applicationId: applicationId.value, name: name.value },
            transaction: this.transaction,
        });
        return row !== null;
    }

    override async insert(applicationId: ApplicationId, workspace: Workspace): Promise<Workspace> {
        assertWorkspaceScope(applicationId, workspace);
        try {
            const record = this.mapper.toPersistence(workspace);
            const create = (transaction?: Transaction) =>
                this.model.create(record, { transaction, silent: true });
            // A rejected unique insert must not leave the caller's PostgreSQL transaction aborted.
            const row = this.transaction
                ? await this.model.sequelize!.transaction({ transaction: this.transaction }, create)
                : await create();
            return this.mapper.toDomain(row.get({ plain: true }));
        } catch (error) {
            throw this.mapWorkspaceWriteError(error, applicationId);
        }
    }

    override async update(applicationId: ApplicationId, workspace: Workspace): Promise<Workspace> {
        assertWorkspaceScope(applicationId, workspace);
        const record = this.mapper.toPersistence(workspace);
        try {
            const [, rows] = await this.model.update(
                {
                    title: record.title,
                    description: record.description,
                    name: record.name,
                    slug: record.slug,
                    updatedAt: record.updatedAt,
                },
                {
                    where: { id: record.id, applicationId: applicationId.value },
                    transaction: this.transaction,
                    silent: true,
                    returning: true,
                }
            );
            const row = rows[0];
            if (!row) throw new EntityNotFoundError('Workspace', record.id);
            return this.mapper.toDomain(row.get({ plain: true }));
        } catch (error) {
            throw this.mapWorkspaceWriteError(error, applicationId);
        }
    }

    private mapWorkspaceWriteError(error: unknown, applicationId: ApplicationId): unknown {
        if (error instanceof UniqueConstraintError) {
            const fields = new Set([
                ...Object.keys(error.fields),
                ...error.errors.map(({ path }) => path),
            ]);
            if (fields.has('id')) return new WorkspaceAlreadyExistsError();
            if (fields.has('name')) return new WorkspaceNameAlreadyExistsError();
            if (fields.has('slug')) return new WorkspaceSlugAlreadyExistsError();
        }
        if (
            foreignKeyConstraintField(error, WORKSPACES_TABLE, {
                applicationId: WORKSPACE_CONSTRAINTS.APPLICATION_ID_FOREIGN_KEY,
            }) === 'applicationId'
        ) {
            return new EntityNotFoundError('Application', applicationId.value);
        }
        return error;
    }
}
