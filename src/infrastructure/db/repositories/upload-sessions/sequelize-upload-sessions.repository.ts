import {
    Op,
    QueryTypes,
    type Transaction,
    UniqueConstraintError,
    type WhereOptions,
} from 'sequelize';

import type { UploadSession } from '../../../../domain/entities/upload-session/session.entity.ts';
import { DomainError, EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { FileNameAlreadyExistsError } from '../../../../domain/errors/file.errors.ts';
import type {
    UploadSessionFilters,
    UploadSessionListScope,
    UploadSessionScope,
    UploadSessionsRepositoryPort,
} from '../../../../domain/ports/upload-sessions-repository.port.ts';
import type {
    PaginatedResult,
    PaginationInput,
} from '../../../../domain/schemas/pagination.schema.ts';
import type { UploadSessionRecord } from '../../../../domain/schemas/upload-session/upload-session.schema.ts';
import type { EntityMapper } from '../../../../domain/shared/entity.mapper.ts';
import { UPLOAD_SESSION_CHUNK_STATUS } from '../../../../domain/types/upload-session/file-chunk-status.types.ts';
import { UPLOAD_SESSION_STATUS } from '../../../../domain/types/upload-session/session-status.types.ts';
import { UPLOAD_SESSION_CONSTRAINTS } from '../../constraints/upload-session.constraints.ts';
import type { UploadSessionModel } from '../../models/upload-session.sequelize.ts';
import type { DbTransactionContext } from '../../shared/db-transaction-context.ts';
import { UPLOAD_SESSION_NAME_RESERVATION_WHERE } from '../../shared/file-name-reservation.ts';
import { SequelizePagePaginationRepository } from '../../shared/sequelize-page-pagination.repository.ts';
import { UPLOAD_SESSION_FILE_CHUNKS_TABLE, UPLOAD_SESSIONS_TABLE } from '../../tables.ts';

type ApplicationId = UploadSession['applicationId'];

const workspaceInclude = { association: 'workspace', required: true };

/** Narrows to the workspace only when the scope names one. */
function whereScope({ applicationId, workspaceId }: UploadSessionScope) {
    return workspaceId
        ? { applicationId: applicationId.value, workspaceId: workspaceId.value }
        : { applicationId: applicationId.value };
}

function assertUploadSessionScope(scope: UploadSessionScope, session: UploadSession): void {
    if (
        !session.applicationId.equals(scope.applicationId) ||
        (scope.workspaceId !== undefined && !session.workspaceId.equals(scope.workspaceId))
    ) {
        throw new DomainError('Upload session belongs to a different application or workspace');
    }
}

export class SequelizeUploadSessionsRepository
    extends SequelizePagePaginationRepository<
        UploadSession,
        UploadSessionRecord,
        [],
        UploadSessionScope
    >
    implements UploadSessionsRepositoryPort
{
    private readonly dbTransactionContext?: DbTransactionContext | null;

    constructor({
        uploadSessionModel,
        uploadSessionMapper,
        dbTransactionContext,
    }: {
        uploadSessionModel: typeof UploadSessionModel;
        uploadSessionMapper: EntityMapper<UploadSession, UploadSessionRecord>;
        dbTransactionContext?: DbTransactionContext | null;
    }) {
        super(uploadSessionModel, uploadSessionMapper, 'id', dbTransactionContext?.transaction, {
            where: whereScope,
            assertEntity: assertUploadSessionScope,
        });
        this.dbTransactionContext = dbTransactionContext;
    }

    async getAdmissionUsage(applicationId: ApplicationId) {
        if (!this.dbTransactionContext?.active || !this.dbTransactionContext.storageLockAcquired) {
            throw new Error(
                'Upload admission requires an active transaction with the storage lock'
            );
        }
        // The disk scan already counts committed parts. Reserve the remaining staging bytes
        // and a full merge copy, including sessions whose publication is still in progress.
        const [usage] = await this.model.sequelize!.query<{
            outstandingSessions: string;
            pendingBytes: string;
        }>(
            `SELECT COUNT(*) FILTER (WHERE s."applicationId" = :applicationId)::text AS "outstandingSessions",
                    COALESCE(SUM(s."totalSizeBytes" + GREATEST(0, s."totalSizeBytes" - (
                        SELECT COALESCE(SUM(c."totalCommittedOffset"), 0)
                        FROM "${UPLOAD_SESSION_FILE_CHUNKS_TABLE}" c
                        WHERE c."uploadId" = s.id AND c.status = :completed
                    ))), 0)::text AS "pendingBytes"
             FROM "${UPLOAD_SESSIONS_TABLE}" s
             WHERE s.status IN (:outstanding)`,
            {
                replacements: {
                    applicationId: applicationId.value,
                    completed: UPLOAD_SESSION_CHUNK_STATUS.COMPLETED,
                    outstanding: [
                        UPLOAD_SESSION_STATUS.CREATED,
                        UPLOAD_SESSION_STATUS.UPLOADING,
                        UPLOAD_SESSION_STATUS.COMMITTING,
                    ],
                },
                type: QueryTypes.SELECT,
                transaction: this.transaction,
            }
        );
        return {
            outstandingSessions: BigInt(usage!.outstandingSessions),
            pendingBytes: BigInt(usage!.pendingBytes),
        };
    }

    async existsInWorkspace(scope: Required<UploadSessionScope>): Promise<boolean> {
        const row = await this.model.findOne({
            attributes: ['id'],
            where: whereScope(scope),
            transaction: this.transaction,
        });
        return row !== null;
    }

    async existsByName(
        scope: Pick<UploadSession, 'applicationId' | 'workspaceId'>,
        namespace: UploadSession['namespace'],
        name: UploadSession['name']
    ): Promise<boolean> {
        const row = await this.model.findOne({
            attributes: ['id'],
            where: {
                ...UPLOAD_SESSION_NAME_RESERVATION_WHERE,
                applicationId: scope.applicationId.value,
                workspaceId: scope.workspaceId.value,
                namespace: namespace.value,
                name: name.value,
            },
            transaction: this.transaction,
        });
        return row !== null;
    }

    override async insert(
        scope: UploadSessionScope,
        session: UploadSession
    ): Promise<UploadSession> {
        assertUploadSessionScope(scope, session);
        const record = this.mapper.toPersistence(session);

        try {
            const insert = (transaction?: Transaction) =>
                this.model.create(record, { transaction, silent: true });
            // Roll back a rejected insert to a savepoint so a name retry can use the same transaction.
            const row = this.transaction
                ? await this.model.sequelize!.transaction({ transaction: this.transaction }, insert)
                : await insert();
            return this.mapper.toDomain(row.get({ plain: true }));
        } catch (error) {
            if (
                error instanceof UniqueConstraintError &&
                'constraint' in error.parent &&
                error.parent.constraint ===
                    UPLOAD_SESSION_CONSTRAINTS.WORKSPACE_NAMESPACE_NAME_UNIQUE
            ) {
                throw new FileNameAlreadyExistsError();
            }
            throw error;
        }
    }

    override async getAll(
        scope: UploadSessionListScope,
        pagination: PaginationInput = {},
        filters: UploadSessionFilters = {}
    ): Promise<PaginatedResult<UploadSession>> {
        const where: WhereOptions<UploadSessionRecord> = {
            applicationId: scope.applicationId.value,
        };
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
            {
                where,
                include: [workspaceInclude],
            },
            (record) => this.mapper.toDomain(record)
        );
    }

    override async findById(
        scope: UploadSessionScope,
        id: UploadSession['id']
    ): Promise<UploadSession | null> {
        const row = await this.model.findOne({
            where: { ...whereScope(scope), id: id.value },
            include: [workspaceInclude],
            transaction: this.transaction,
        });
        return row ? this.mapper.toDomain(row.get({ plain: true })) : null;
    }

    async findByIdWithChunks(
        applicationId: ApplicationId,
        id: UploadSession['id']
    ): Promise<UploadSession | null> {
        const row = await this.model.findOne({
            where: { ...whereScope({ applicationId }), id: id.value },
            include: [workspaceInclude, { association: 'fileChunks' }],
            order: [['fileChunks', 'partSign', 'ASC']],
            transaction: this.transaction,
        });
        return row ? this.mapper.toDomain(row.get({ plain: true })) : null;
    }

    async findByIdForUpdate(
        applicationId: ApplicationId,
        id: UploadSession['id']
    ): Promise<UploadSession | null> {
        if (!this.transaction) throw new Error('Upload session row locking requires a transaction');

        const row = await this.model.findOne({
            where: { applicationId: applicationId.value, id: id.value },
            transaction: this.transaction,
            lock: this.transaction.LOCK.UPDATE,
        });
        return row ? this.mapper.toDomain(row.get({ plain: true })) : null;
    }

    override async update(
        scope: UploadSessionScope,
        session: UploadSession
    ): Promise<UploadSession> {
        assertUploadSessionScope(scope, session);
        const record = this.mapper.toPersistence(session);
        const [, rows] = await this.model.update(
            {
                status: record.status,
                lastChunkUploadedId: record.lastChunkUploadedId,
                lastChunkUploadedAt: record.lastChunkUploadedAt,
                completedAt: record.completedAt,
                filePublicationMetadata: record.filePublicationMetadata,
            },
            {
                where: { ...whereScope(scope), id: record.id },
                transaction: this.transaction,
                returning: true,
            }
        );
        const row = rows[0];
        if (!row) throw new EntityNotFoundError('UploadSession', record.id);
        return this.mapper.toDomain(row.get({ plain: true }));
    }
}
