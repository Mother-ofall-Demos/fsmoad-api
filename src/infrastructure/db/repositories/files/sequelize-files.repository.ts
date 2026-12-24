import { Op, type Transaction, UniqueConstraintError, type WhereOptions } from 'sequelize';

import type { File } from '../../../../domain/entities/file/file.entity.ts';
import { DomainError, EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { FileNameAlreadyExistsError } from '../../../../domain/errors/file.errors.ts';
import type {
    FileFilters,
    FileListScope,
    FileScope,
    FilesRepositoryPort,
} from '../../../../domain/ports/files-repository.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import type { FileDTOData, FileRecord } from '../../../../domain/schemas/file/file.schema.ts';
import type {
    PaginatedResult,
    PaginationInput,
} from '../../../../domain/schemas/pagination.schema.ts';
import type { EntityMapper } from '../../../../domain/shared/entity.mapper.ts';
import { FILE_STATUS } from '../../../../domain/types/file/status.type.ts';
import type { Extension } from '../../../../domain/value-objects/file/extension.vo.ts';
import type { Namespace } from '../../../../domain/value-objects/file/namespace.vo.ts';
import type { Name } from '../../../../domain/value-objects/name.vo.ts';
import { Id as WorkspaceId } from '../../../../domain/value-objects/workspace/id.vo.ts';
import type { Slug as WorkspaceSlug } from '../../../../domain/value-objects/workspace/slug.vo.ts';
import { FILE_CONSTRAINTS } from '../../constraints/file.constraints.ts';
import type { FileModel } from '../../models/file.sequelize.ts';
import type { DbTransactionContext } from '../../shared/db-transaction-context.ts';
import { FILE_NAME_RESERVATION_WHERE } from '../../shared/file-name-reservation.ts';
import { foreignKeyConstraintName } from '../../shared/foreign-key-constraint.ts';
import { SequelizePagePaginationRepository } from '../../shared/sequelize-page-pagination.repository.ts';
import { FILES_TABLE } from '../../tables.ts';

function assertFileScope(scope: FileScope, file: File): void {
    if (
        !file.applicationId.equals(scope.applicationId) ||
        !file.workspaceId.equals(scope.workspaceId)
    ) {
        throw new DomainError('File belongs to a different application or workspace');
    }
}

function assertFileUpdateWorkspaceScope(scope: FileScope, file: File): void {
    if (!file.applicationId.equals(scope.applicationId)) {
        throw new DomainError('File belongs to a different application');
    }
}

export class SequelizeFilesRepository
    extends SequelizePagePaginationRepository<File, FileRecord, [], FileScope>
    implements FilesRepositoryPort
{
    private readonly utcDateService: UtcDatePort;

    constructor({
        fileModel,
        fileMapper,
        dbTransactionContext,
        utcDateService,
    }: {
        fileModel: typeof FileModel;
        fileMapper: EntityMapper<File, FileRecord, FileDTOData>;
        dbTransactionContext?: DbTransactionContext | null;
        utcDateService: UtcDatePort;
    }) {
        super(fileModel, fileMapper, 'id', dbTransactionContext?.transaction, {
            where: (scope) => ({
                applicationId: scope.applicationId.value,
                workspaceId: scope.workspaceId.value,
            }),
            assertEntity: assertFileScope,
        });
        this.utcDateService = utcDateService;
    }

    async existsByName(
        scope: FileScope,
        namespace: File['namespace'],
        name: File['name'],
        excludingId?: File['id']
    ): Promise<boolean> {
        const where: WhereOptions<FileRecord> = {
            ...FILE_NAME_RESERVATION_WHERE,
            applicationId: scope.applicationId.value,
            workspaceId: scope.workspaceId.value,
            namespace: namespace.value,
            name: name.value,
        };
        if (excludingId) where.id = { [Op.ne]: excludingId.value };
        const row = await this.model.findOne({
            attributes: ['id'],
            where,
            transaction: this.transaction,
        });
        return row !== null;
    }

    override async getAll(
        scope: FileListScope,
        pagination: PaginationInput = {},
        filters: FileFilters = {}
    ): Promise<PaginatedResult<File>> {
        const where: WhereOptions<FileRecord> = { applicationId: scope.applicationId.value };
        if (filters.workspaceId !== undefined) where.workspaceId = filters.workspaceId.value;
        if (filters.namespace !== undefined) where.namespace = filters.namespace.value;
        if (filters.mimeType !== undefined) where.mimeType = filters.mimeType.value;
        if (filters.extension !== undefined) where.extension = filters.extension.value;
        if (filters.status !== undefined) where.status = filters.status.value;

        const query = filters.q?.trim();
        if (query) {
            const escapedQuery = query.replaceAll(/[\\%_]/g, String.raw`\$&`);
            where.searchTerm = { [Op.iLike]: `%${escapedQuery}%` };
        }

        return this.findPage(
            pagination,
            { where, include: [{ association: 'workspace', required: true }] },
            (record) => this.mapper.toDomain(record)
        );
    }

    async findByIdForApplication(
        applicationId: File['applicationId'],
        id: File['id']
    ): Promise<File | null> {
        const row = await this.model.findOne({
            where: { id: id.value, applicationId: applicationId.value },
            include: [{ association: 'workspace', required: true }],
            transaction: this.transaction,
        });
        return row ? this.mapper.toDomain(row.get({ plain: true })) : null;
    }

    async findByWorkspaceAndPath(
        applicationId: File['applicationId'],
        workspaceId: File['workspaceId'],
        namespace: Namespace,
        fileName: Name,
        extension: Extension
    ): Promise<File | null> {
        const row = await this.model.findOne({
            where: {
                ...FILE_NAME_RESERVATION_WHERE,
                applicationId: applicationId.value,
                workspaceId: workspaceId.value,
                namespace: namespace.value,
                name: fileName.value,
                extension: extension.value,
            },
            include: [{ association: 'workspace', required: true }],
            transaction: this.transaction,
        });
        return row ? this.mapper.toDomain(row.get({ plain: true })) : null;
    }

    async findByWorkspaceSlugAndFileName(
        applicationId: File['applicationId'],
        workspaceSlug: WorkspaceSlug,
        fileName: Name,
        extension: Extension
    ): Promise<File[]> {
        const rows = await this.model.findAll({
            where: {
                ...FILE_NAME_RESERVATION_WHERE,
                applicationId: applicationId.value,
                name: fileName.value,
                extension: extension.value,
            },
            include: [
                {
                    association: 'workspace',
                    required: true,
                    where: { applicationId: applicationId.value, slug: workspaceSlug.value },
                },
            ],
            limit: 2,
            transaction: this.transaction,
        });
        return rows.map((row) => this.mapper.toDomain(row.get({ plain: true })));
    }

    async findByIdForUpdate(
        applicationId: File['applicationId'],
        id: File['id']
    ): Promise<File | null> {
        if (!this.transaction) throw new Error('File row locking requires a transaction');

        const row = await this.model.findOne({
            where: { id: id.value, applicationId: applicationId.value },
            transaction: this.transaction,
            lock: this.transaction.LOCK.UPDATE,
        });
        return row ? this.mapper.toDomain(row.get({ plain: true })) : null;
    }

    override async insert(scope: FileScope, file: File): Promise<File> {
        assertFileScope(scope, file);
        const record = this.mapper.toPersistence(file);
        const row = await this.writeFile((transaction) =>
            this.model.create(record, { transaction, silent: true })
        );
        return this.mapper.toDomain(row.get({ plain: true }));
    }

    override async update(scope: FileScope, file: File): Promise<File> {
        assertFileScope(scope, file);
        const record = this.mapper.toPersistence(file);

        return this.updateScopedFile(scope, record.id, {
            name: record.name,
            namespace: record.namespace,
            mimeType: record.mimeType,
            extension: record.extension,
            searchTerm: record.searchTerm,
            checksum: record.checksum,
            metadata: record.metadata,
            sizeBytes: record.sizeBytes,
            status: record.status,
            rowVersion: record.rowVersion,
            updatedAt: record.updatedAt,
            deletedAt: record.deletedAt,
            retentionUntil: record.retentionUntil,
            purgedAt: record.purgedAt,
        });
    }

    async updateDetails(scope: FileScope, file: File): Promise<File> {
        assertFileScope(scope, file);
        const record = this.mapper.toPersistence(file);

        return this.updateScopedFile(scope, record.id, {
            name: record.name,
            namespace: record.namespace,
            metadata: record.metadata,
            searchTerm: record.searchTerm,
            updatedAt: record.updatedAt,
        });
    }

    async updateWorkspace(scope: FileScope, file: File): Promise<File> {
        assertFileUpdateWorkspaceScope(scope, file);
        const record = this.mapper.toPersistence(file);

        try {
            return await this.updateScopedFile(scope, record.id, {
                workspaceId: record.workspaceId,
                updatedAt: record.updatedAt,
            });
        } catch (error) {
            if (
                foreignKeyConstraintName(error, FILES_TABLE) ===
                FILE_CONSTRAINTS.WORKSPACE_APPLICATION_FOREIGN_KEY
            ) {
                throw new EntityNotFoundError('Workspace', record.workspaceId);
            }
            throw error;
        }
    }

    async listAllForUpdate(scope: FileScope): Promise<File[]> {
        if (!this.transaction) {
            throw new Error('File row locking requires a transaction');
        }

        const rows = await this.model.findAll({
            where: {
                applicationId: scope.applicationId.value,
                workspaceId: scope.workspaceId.value,
            },
            order: [['id', 'ASC']],
            transaction: this.transaction,
            lock: this.transaction.LOCK.UPDATE,
        });

        return rows.map((row) => this.mapper.toDomain(row.get({ plain: true })));
    }

    async updateWorkspaceBatch(scope: FileScope, newWorkspace: WorkspaceId): Promise<void> {
        const where = {
            applicationId: scope.applicationId.value,
            workspaceId: scope.workspaceId.value,
        };

        await this.writeFile((transaction) =>
            this.model.update(
                {
                    workspaceId: newWorkspace.value,
                    updatedAt: this.utcDateService.now(),
                },
                { where, transaction, silent: true }
            )
        );
    }

    override async delete(
        scope: FileScope,
        id: File['id'],
        expectedRowVersion?: File['rowVersion']
    ): Promise<void> {
        const where = {
            id: id.value,
            applicationId: scope.applicationId.value,
            workspaceId: scope.workspaceId.value,
            status: FILE_STATUS.READY,
        };
        let rowVersion = expectedRowVersion?.value;
        if (rowVersion === undefined) {
            const row = await this.model.findOne({
                attributes: ['rowVersion'],
                where,
                transaction: this.transaction,
            });
            if (!row) {
                throw new EntityNotFoundError('File', id.value);
            }
            rowVersion = BigInt(row.get({ plain: true }).rowVersion);
        }

        const deletedAt = this.utcDateService.now();
        const retentionUntil = new Date(deletedAt);
        retentionUntil.setUTCDate(retentionUntil.getUTCDate() + 7);
        const [updatedRows] = await this.model.update(
            {
                status: FILE_STATUS.DELETED,
                deletedAt,
                updatedAt: deletedAt,
                retentionUntil,
                rowVersion: (rowVersion + 1n).toString(),
            },
            {
                where: { ...where, rowVersion: rowVersion.toString() },
                transaction: this.transaction,
                silent: true,
            }
        );
        if (updatedRows === 0) {
            throw new EntityNotFoundError('File', id.value);
        }
    }

    async hardDeleteBatch(scope: FileScope): Promise<void> {
        const where = {
            applicationId: scope.applicationId.value,
            workspaceId: scope.workspaceId.value,
        };
        await this.model.destroy({
            where,
            transaction: this.transaction,
            force: true,
        });
    }

    async restore(scope: FileScope, id: File['id']): Promise<File> {
        return this.updateScopedFile(
            scope,
            id.value,
            {
                status: FILE_STATUS.READY,
                deletedAt: null,
                retentionUntil: null,
                updatedAt: this.utcDateService.now(),
            },
            { status: FILE_STATUS.DELETED, purgedAt: null }
        );
    }

    private async updateScopedFile(
        scope: FileScope,
        id: FileRecord['id'],
        changes: Partial<FileRecord>,
        conditions: WhereOptions<FileRecord> = {}
    ): Promise<File> {
        const [, rows] = await this.writeFile((transaction) =>
            this.model.update(changes, {
                where: {
                    ...conditions,
                    id,
                    applicationId: scope.applicationId.value,
                    workspaceId: scope.workspaceId.value,
                },
                transaction,
                silent: true,
                returning: true,
            })
        );
        const row = rows[0];

        if (!row) {
            throw new EntityNotFoundError('File', id);
        }

        await row.reload({
            include: [{ association: 'workspace', required: true }],
            transaction: this.transaction,
        });
        return this.mapper.toDomain(row.get({ plain: true }));
    }

    private async writeFile<T>(write: (transaction?: Transaction) => Promise<T>): Promise<T> {
        try {
            // A savepoint lets the caller retry a rejected write in the same PostgreSQL transaction.
            return this.transaction
                ? await this.model.sequelize!.transaction({ transaction: this.transaction }, write)
                : await write();
        } catch (error) {
            if (
                error instanceof UniqueConstraintError &&
                'constraint' in error.parent &&
                error.parent.constraint === FILE_CONSTRAINTS.WORKSPACE_NAMESPACE_NAME_UNIQUE
            ) {
                throw new FileNameAlreadyExistsError();
            }
            throw error;
        }
    }
}
