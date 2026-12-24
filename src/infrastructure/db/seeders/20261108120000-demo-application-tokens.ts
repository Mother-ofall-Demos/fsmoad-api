import { createHash, randomBytes } from 'node:crypto';

import { Op, type QueryInterface, QueryTypes } from 'sequelize';

import {
    APPLICATION_TOKEN_KEY_CONSTANT_PREFIX,
    APPLICATION_TOKEN_KEY_HASH_ALGORITHM,
    APPLICATION_TOKEN_KEY_HASH_BYTES_COUNT,
    APPLICATION_TOKEN_KEY_PARTS_STRING,
    APPLICATION_TOKEN_KEY_SEPARATOR,
} from '../../../domain/constants/application-token.constants.ts';
import { ApplicationTokenRecordSchema } from '../../../domain/schemas/application/application-token.schema.ts';
import { DEMO_APPLICATION_TOKENS } from '../seed-data/application-tokens.seed-data.ts';
import { APPLICATION_TOKENS_TABLE } from '../tables.ts';

export async function up(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        const [timestamp] = await queryInterface.sequelize.query<{ now: Date }>(
            'SELECT CURRENT_TIMESTAMP AS "now"',
            { type: QueryTypes.SELECT, transaction }
        );
        if (!timestamp) throw new Error('Unable to read the database timestamp');
        const records = DEMO_APPLICATION_TOKENS.map((fixture) => {
            const secret = randomBytes(APPLICATION_TOKEN_KEY_HASH_BYTES_COUNT).toString(
                APPLICATION_TOKEN_KEY_PARTS_STRING
            );
            const token = [APPLICATION_TOKEN_KEY_CONSTANT_PREFIX, fixture.keyPrefix, secret].join(
                APPLICATION_TOKEN_KEY_SEPARATOR
            );
            return ApplicationTokenRecordSchema.parse({
                ...fixture,
                keyHash: createHash(APPLICATION_TOKEN_KEY_HASH_ALGORITHM).update(token).digest(),
                expiresAt: timestamp.now,
                revokedAt: timestamp.now,
                lastUsedAt: null,
                createdAt: timestamp.now,
            });
        });
        await queryInterface.bulkInsert(APPLICATION_TOKENS_TABLE, records, { transaction });
    });
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        await queryInterface.bulkDelete(
            APPLICATION_TOKENS_TABLE,
            { id: { [Op.in]: DEMO_APPLICATION_TOKENS.map(({ id }) => id) } },
            { transaction }
        );
    });
}
