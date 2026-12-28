import { literal, Op, QueryTypes } from 'sequelize';

import type { UpdateSessionFileChunk } from '../../../../domain/entities/upload-session/file-chunk.entity.ts';
import { DomainError, EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import type {
    UploadProgress,
    UploadSessionFileChunksRepositoryPort,
} from '../../../../domain/ports/upload-session-file-chunks-repository.port.ts';
import type { UploadSessionFileChunkRecord } from '../../../../domain/schemas/upload-session/file-chunk.schema.ts';
import type { EntityMapper } from '../../../../domain/shared/entity.mapper.ts';
import { UPLOAD_SESSION_CHUNK_STATUS } from '../../../../domain/types/upload-session/file-chunk-status.types.ts';
import type { UploadSessionFileChunkModel } from '../../models/upload-session-file-chunk.sequelize.ts';
import type { DbTransactionContext } from '../../shared/db-transaction-context.ts';
import { SequelizePagePaginationRepository } from '../../shared/sequelize-page-pagination.repository.ts';
import { UPLOAD_SESSION_FILE_CHUNKS_TABLE } from '../../tables.ts';

type UploadId = UpdateSessionFileChunk['uploadId'];

function assertFileChunkScope(uploadId: UploadId, chunk: UpdateSessionFileChunk): void {
    if (!chunk.uploadId.equals(uploadId)) {
        throw new DomainError('File chunk belongs to a different upload session');
    }
}

export class SequelizeUploadSessionFileChunksRepository
    extends SequelizePagePaginationRepository<
        UpdateSessionFileChunk,
        UploadSessionFileChunkRecord,
        [],
        UploadId
    >
    implements UploadSessionFileChunksRepositoryPort
{
    constructor({
        uploadSessionFileChunkModel,
        uploadSessionFileChunkMapper,
        dbTransactionContext,
    }: {
        uploadSessionFileChunkModel: typeof UploadSessionFileChunkModel;
        uploadSessionFileChunkMapper: EntityMapper<
            UpdateSessionFileChunk,
            UploadSessionFileChunkRecord
        >;
        dbTransactionContext?: DbTransactionContext | null;
    }) {
        super(
            uploadSessionFileChunkModel,
            uploadSessionFileChunkMapper,
            'id',
            dbTransactionContext?.transaction,
            {
                where: (uploadId) => ({ uploadId: uploadId.value }),
                assertEntity: assertFileChunkScope,
            }
        );
    }

    async getPartRange(uploadId: UploadId, first: number, limit: number) {
        const rows = await this.model.findAll({
            where: {
                uploadId: uploadId.value,
                partSign: { [Op.between]: [first, first + limit - 1] },
            },
            order: [['partSign', 'ASC']],
            transaction: this.transaction,
        });
        return rows.map((row) => this.mapper.toDomain(row.get({ plain: true })));
    }

    async getCommittedBytes(uploadId: UploadId): Promise<bigint> {
        const row = await this.model.findOne({
            attributes: [[literal('COALESCE(SUM("totalCommittedOffset"), 0)::text'), 'committed']],
            where: { uploadId: uploadId.value },
            transaction: this.transaction,
            rejectOnEmpty: true,
        });
        return BigInt(row.get('committed') as string);
    }

    async getUploadProgress(uploadId: UploadId): Promise<UploadProgress> {
        // A missing on-demand part breaks the sequence even when later rows are complete.
        // Compute both values from one snapshot and keep byte counts exact across the driver.
        const [progress] = await this.model.sequelize!.query<{
            resumeOffset: string;
            committedBytes: string;
        }>(
            `WITH ordered AS (
                SELECT "partSign", "initialByte", "lastByte", "totalCommittedOffset", status,
                       ROW_NUMBER() OVER parts AS expected_sign,
                       LAG("lastByte", 1, 0) OVER parts AS previous_end
                FROM "${UPLOAD_SESSION_FILE_CHUNKS_TABLE}"
                WHERE "uploadId" = :uploadId
                WINDOW parts AS (ORDER BY "partSign")
            ), prefixes AS (
                SELECT "lastByte", "totalCommittedOffset",
                       BOOL_AND(
                           "partSign" = expected_sign AND "initialByte" = previous_end
                           AND "lastByte" > "initialByte" AND status = :completed
                           AND "totalCommittedOffset" = "lastByte" - "initialByte"
                       ) OVER (ORDER BY "partSign" ROWS UNBOUNDED PRECEDING) AS in_prefix
                FROM ordered
            )
            SELECT COALESCE(MAX("lastByte") FILTER (WHERE in_prefix), 0)::text AS "resumeOffset",
                   COALESCE(SUM("totalCommittedOffset"), 0)::text AS "committedBytes"
            FROM prefixes`,
            {
                replacements: {
                    uploadId: uploadId.value,
                    completed: UPLOAD_SESSION_CHUNK_STATUS.COMPLETED,
                },
                type: QueryTypes.SELECT,
                transaction: this.transaction,
            }
        );
        return {
            resumeOffset: BigInt(progress!.resumeOffset),
            committedBytes: BigInt(progress!.committedBytes),
        };
    }

    async findByPartSign(
        uploadId: UploadId,
        partSign: UpdateSessionFileChunk['partSign']
    ): Promise<UpdateSessionFileChunk | null> {
        const row = await this.model.findOne({
            where: { uploadId: uploadId.value, partSign: partSign.value },
            transaction: this.transaction,
        });
        return row ? this.mapper.toDomain(row.get({ plain: true })) : null;
    }

    async findByPartOffset(
        uploadId: UploadId,
        initialByte: UpdateSessionFileChunk['initialByte']
    ): Promise<UpdateSessionFileChunk | null> {
        const row = await this.model.findOne({
            where: { uploadId: uploadId.value, initialByte: initialByte.value },
            transaction: this.transaction,
        });
        return row ? this.mapper.toDomain(row.get({ plain: true })) : null;
    }

    async getUploadPartsWithOffsetContent(uploadId: UploadId): Promise<UpdateSessionFileChunk[]> {
        const rows = await this.model.findAll({
            where: { uploadId: uploadId.value, totalCommittedOffset: { [Op.gt]: 0 } },
            transaction: this.transaction,
        });
        return rows.map((row) => this.mapper.toDomain(row.get({ plain: true })));
    }

    async insertMany(chunks: UpdateSessionFileChunk[]): Promise<UpdateSessionFileChunk[]> {
        const records = chunks.map((chunk) => this.mapper.toPersistence(chunk));
        const rows = await this.model.bulkCreate(records, { transaction: this.transaction });
        return rows.map((row) => this.mapper.toDomain(row.get({ plain: true })));
    }

    override async update(
        uploadId: UploadId,
        chunk: UpdateSessionFileChunk
    ): Promise<UpdateSessionFileChunk> {
        assertFileChunkScope(uploadId, chunk);
        const record = this.mapper.toPersistence(chunk);
        const [, rows] = await this.model.update(
            {
                status: record.status,
                totalCommittedOffset: record.totalCommittedOffset,
                completedAt: record.completedAt,
            },
            {
                where: { uploadId: uploadId.value, id: record.id },
                transaction: this.transaction,
                returning: true,
            }
        );
        const row = rows[0];
        if (!row) throw new EntityNotFoundError('UploadSessionFileChunk', record.id);
        return this.mapper.toDomain(row.get({ plain: true }));
    }
}
