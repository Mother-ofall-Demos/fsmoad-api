import { Op } from 'sequelize';

import type { UpdateSessionFileChunk } from '../../../../domain/entities/upload-session/file-chunk.entity.ts';
import { DomainError, EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import type { UploadSessionFileChunksRepositoryPort } from '../../../../domain/ports/upload-session-file-chunks-repository.port.ts';
import type { UploadSessionFileChunkRecord } from '../../../../domain/schemas/upload-session/file-chunk.schema.ts';
import type { EntityMapper } from '../../../../domain/shared/entity.mapper.ts';
import type { UploadSessionFileChunkModel } from '../../models/upload-session-file-chunk.sequelize.ts';
import type { DbTransactionContext } from '../../shared/db-transaction-context.ts';
import { SequelizePagePaginationRepository } from '../../shared/sequelize-page-pagination.repository.ts';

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
