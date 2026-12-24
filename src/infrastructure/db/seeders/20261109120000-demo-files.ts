import { Op, type QueryInterface, QueryTypes } from 'sequelize';

import { FileSchema } from '../../../domain/schemas/file/file.schema.ts';
import { WorkspaceSchema } from '../../../domain/schemas/workspace/workspace.schema.ts';
import { Extension } from '../../../domain/value-objects/file/extension.vo.ts';
import { MimeType } from '../../../domain/value-objects/file/mime-type.vo.ts';
import { Name } from '../../../domain/value-objects/file/name.vo.ts';
import { Namespace } from '../../../domain/value-objects/file/namespace.vo.ts';
import { SearchTerm } from '../../../domain/value-objects/file/search-term.vo.ts';
import { DEMO_FILE_WORKSPACE, DEMO_FILES } from '../seed-data/files.seed-data.ts';
import { FILES_TABLE, WORKSPACES_TABLE } from '../tables.ts';

export async function up(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        const [timestamp] = await queryInterface.sequelize.query<{ now: Date }>(
            'SELECT CURRENT_TIMESTAMP AS "now"',
            { type: QueryTypes.SELECT, transaction }
        );
        if (!timestamp) throw new Error('Unable to read the database timestamp');
        const workspace = WorkspaceSchema.parse({
            ...DEMO_FILE_WORKSPACE,
            createdAt: timestamp.now,
            updatedAt: timestamp.now,
        });
        await queryInterface.bulkInsert(WORKSPACES_TABLE, [workspace], { transaction });
        const records = DEMO_FILES.map((fixture) => {
            const file = FileSchema.parse({
                ...fixture,
                createdAt: timestamp.now,
                updatedAt: timestamp.now,
                deletedAt: null,
                retentionUntil: null,
                purgedAt: null,
                searchTerm: SearchTerm.generate(
                    Name.from(fixture.name),
                    Namespace.from(fixture.namespace),
                    MimeType.from(fixture.mimeType),
                    Extension.from(fixture.extension)
                ).value,
            });
            return {
                ...file,
                metadata: JSON.stringify(file.metadata),
                sizeBytes: file.sizeBytes.toString(),
                rowVersion: file.rowVersion.toString(),
            };
        });
        await queryInterface.bulkInsert(FILES_TABLE, records, { transaction });
    });
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        await queryInterface.bulkDelete(
            FILES_TABLE,
            { id: { [Op.in]: DEMO_FILES.map(({ id }) => id) } },
            { transaction }
        );
        await queryInterface.bulkDelete(
            WORKSPACES_TABLE,
            { id: DEMO_FILE_WORKSPACE.id, applicationId: DEMO_FILE_WORKSPACE.applicationId },
            { transaction }
        );
    });
}
