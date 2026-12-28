import type { QueryInterface } from 'sequelize';

import { UPLOAD_SESSION_FILE_CHUNK_CONSTRAINTS } from '../constraints/upload-session-file-chunk.constraints.ts';
import { UPLOAD_SESSION_FILE_CHUNKS_TABLE, UPLOAD_SESSIONS_TABLE } from '../tables.ts';

async function changePartFormat(queryInterface: QueryInterface, onDemand: boolean) {
    const digits = onDemand ? '([0-9]{10}|[1-9][0-9]{10,15})' : '[0-9]{10}';
    const constraint = UPLOAD_SESSION_FILE_CHUNK_CONSTRAINTS.OBJECT_ID_VALID;
    await queryInterface.sequelize.transaction(async (transaction) => {
        if (onDemand) {
            await queryInterface.sequelize.query(
                `ALTER TABLE "${UPLOAD_SESSIONS_TABLE}" ADD COLUMN "partsOnDemand" BOOLEAN NOT NULL DEFAULT FALSE`,
                { transaction }
            );
        } else {
            const [rows] = await queryInterface.sequelize.query(
                `SELECT 1 FROM "${UPLOAD_SESSIONS_TABLE}" WHERE "partsOnDemand" LIMIT 1`,
                { transaction }
            );
            if (rows.length > 0) throw new Error('Cannot downgrade sessions with on-demand parts');
            await queryInterface.sequelize.query(
                `ALTER TABLE "${UPLOAD_SESSIONS_TABLE}" DROP COLUMN "partsOnDemand"`,
                { transaction }
            );
        }
        await queryInterface.sequelize.query(
            String.raw`ALTER TABLE "${UPLOAD_SESSION_FILE_CHUNKS_TABLE}"
             DROP CONSTRAINT "${constraint}",
             ADD CONSTRAINT "${constraint}" CHECK ("objectId" ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/upload-${digits}\.part$')`,
            { transaction }
        );
    });
}

export async function up(queryInterface: QueryInterface): Promise<void> {
    await changePartFormat(queryInterface, true);
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    await changePartFormat(queryInterface, false);
}
