import { DataTypes, type Model, type ModelStatic, type Transaction } from 'sequelize';
import type { TestContext } from 'vitest';

import { DomainError } from '../../../../src/domain/errors/domain.error.ts';
import type { CursorPaginationInput } from '../../../../src/domain/schemas/cursor-pagination.schema.ts';
import type { EntityMapper } from '../../../../src/domain/shared/entity.mapper.ts';
import { Id } from '../../../../src/domain/value-objects/id.vo.ts';
import { SequelizeCursorPaginationRepository } from '../../../../src/infrastructure/db/shared/sequelize-cursor-pagination.repository.ts';
import { ApiTestDatabase } from '../../database/database.helper.ts';

interface RecordData {
    id: string;
    createdAt: Date;
    name: string | null;
    applicationId: string;
}

interface ExampleEntity extends Omit<RecordData, 'id'> {
    id: Id;
}

export const cursorPaginationMapper: EntityMapper<ExampleEntity, RecordData> = {
    toDomain: ({ id, ...record }) => ({ id: Id.from(id), ...record }),
    toPersistence: ({ id, ...entity }) => ({ id: id.value, ...entity }),
    toDTO: ({ id, ...entity }) => ({ id: id.value, ...entity }),
};

export class ExampleRepository extends SequelizeCursorPaginationRepository<
    ExampleEntity,
    RecordData,
    [],
    string
> {
    constructor(model: ModelStatic<Model<RecordData, RecordData>>, transaction?: Transaction) {
        super(model, cursorPaginationMapper, 'id', transaction, {
            where: (applicationId) => ({ applicationId }),
            assertEntity: (applicationId, entity) => {
                if (applicationId !== entity.applicationId) throw new DomainError('wrong scope');
            },
        });
    }

    listByName(name: string, input: CursorPaginationInput) {
        return this.findCursorPage(
            input,
            { where: { applicationId: 'tenant-a', name } },
            (record) => cursorPaginationMapper.toDomain(record)
        );
    }
}

export function createCursorPaginationRecords(): RecordData[] {
    return [
        { name: 'same', createdAt: new Date('2026-12-18T10:00:00Z') },
        { name: 'same', createdAt: new Date('2026-12-18T10:00:00Z') },
        { name: 'alpha', createdAt: new Date('2026-12-18T11:00:00Z') },
        { name: null, createdAt: new Date('2026-12-18T12:00:00Z') },
        { name: 'beta', createdAt: new Date('2026-12-18T11:00:00Z') },
        { name: null, createdAt: new Date('2026-12-18T11:00:00Z') },
        { name: 'other', createdAt: new Date('2026-12-18T10:00:00Z') },
    ].map((record, index) => ({
        ...record,
        id: `c4a5d97b-7b50-46df-9889-c8f5fc17cc8${index + 1}`,
        applicationId: index === 6 ? 'tenant-b' : 'tenant-a',
    }));
}

export async function createCursorPaginationIntegrationFixture(context: TestContext) {
    const database = await ApiTestDatabase.create({ throughMigration: '0001-applications.ts' });
    const connection = database.createConnection();
    context.onTestFinished(async () => {
        try {
            await connection?.close();
        } finally {
            await database.close();
        }
    });
    const model = connection.define<Model<RecordData, RecordData>>(
        'CursorPaginationExample',
        {
            id: { type: DataTypes.UUID, primaryKey: true },
            createdAt: { type: DataTypes.DATE, allowNull: false },
            name: { type: DataTypes.STRING, allowNull: true },
            applicationId: { type: DataTypes.STRING, allowNull: false },
        },
        { tableName: 'cursor_pagination_examples', timestamps: false }
    );
    await model.sync();
    const records = createCursorPaginationRecords();
    await model.bulkCreate(records);
    return { database, connection, model, records, repository: new ExampleRepository(model) };
}
