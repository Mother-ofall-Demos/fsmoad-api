import { DataTypes, Op, type QueryInterface } from 'sequelize';

import {
    APPLICATION_CONSTRAINTS,
    APPLICATION_INDEXES,
} from '../constraints/application.constraints.ts';
import { APPLICATIONS_TABLE } from '../tables.ts';

// Freeze this migration's defaults and vocabulary so future domain changes cannot alter its replay.
const initialQuotaBytes = '17179869184'; // 16 GiB
const initialStatuses = ['active', 'suspended', 'deleted'];
const maximumBytes = '9223372036854775807'; // about 9.22 EB (exabytes)

export async function up(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        await queryInterface.createTable(
            APPLICATIONS_TABLE,
            {
                id: { type: DataTypes.UUID, allowNull: false },
                name: { type: DataTypes.TEXT, allowNull: false },
                status: { type: DataTypes.TEXT, allowNull: false },
                quotaBytes: {
                    type: DataTypes.BIGINT,
                    allowNull: false,
                    defaultValue: initialQuotaBytes,
                },
                usedBytes: {
                    type: DataTypes.BIGINT,
                    allowNull: false,
                    defaultValue: '0',
                },
                reservedBytes: {
                    type: DataTypes.BIGINT,
                    allowNull: false,
                    defaultValue: '0',
                },
                createdAt: { type: DataTypes.DATE, allowNull: false },
                updatedAt: { type: DataTypes.DATE, allowNull: false },
            },
            { transaction }
        );
        await queryInterface.addConstraint(APPLICATIONS_TABLE, {
            name: APPLICATION_CONSTRAINTS.PRIMARY_KEY,
            type: 'primary key',
            fields: ['id'],
            transaction,
        });
        await queryInterface.addConstraint(APPLICATIONS_TABLE, {
            name: APPLICATION_CONSTRAINTS.STATUS_VALID,
            type: 'check',
            fields: ['status'],
            where: { status: { [Op.in]: initialStatuses } },
            transaction,
        });
        const nonnegativeConstraints = {
            quotaBytes: APPLICATION_CONSTRAINTS.QUOTA_BYTES_NONNEGATIVE,
            usedBytes: APPLICATION_CONSTRAINTS.USED_BYTES_NONNEGATIVE,
            reservedBytes: APPLICATION_CONSTRAINTS.RESERVED_BYTES_NONNEGATIVE,
        };
        for (const [field, name] of Object.entries(nonnegativeConstraints)) {
            await queryInterface.addConstraint(APPLICATIONS_TABLE, {
                name,
                type: 'check',
                fields: [field],
                where: { [field]: { [Op.gte]: 0 } },
                transaction,
            });
        }
        // Subtraction avoids evaluating an overflowing usedBytes + reservedBytes expression.
        // A quota may be lowered below current usage, so do not constrain counters to quotaBytes.
        await queryInterface.sequelize.query(
            `ALTER TABLE "${APPLICATIONS_TABLE}"
             ADD CONSTRAINT "${APPLICATION_CONSTRAINTS.NAME_NOT_EMPTY}" CHECK (char_length("name") > 0),
             ADD CONSTRAINT "${APPLICATION_CONSTRAINTS.BYTE_COUNTERS_WITHIN_RANGE}"
                 CHECK ("usedBytes" <= ${maximumBytes} - "reservedBytes")`,
            { transaction }
        );
        await queryInterface.addIndex(APPLICATIONS_TABLE, ['status'], {
            name: APPLICATION_INDEXES.STATUS_INDEX,
            transaction,
        });
    });
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        await queryInterface.dropTable(APPLICATIONS_TABLE, { transaction });
    });
}
