import { DatabaseError, ForeignKeyConstraintError, UniqueConstraintError } from 'sequelize';
import { describe, expect, test } from 'vitest';

import { APPLICATION_CONSTRAINTS } from '../constraints/application.constraints.ts';
import { APPLICATION_TOKEN_CONSTRAINTS } from '../constraints/application-token.constraints.ts';
import { RESPONSE_LOG_CONSTRAINTS } from '../constraints/response-log.constraints.ts';
import { UPLOAD_SESSION_FILE_CHUNK_CONSTRAINTS } from '../constraints/upload-session-file-chunk.constraints.ts';
import {
    APPLICATION_TOKENS_TABLE,
    APPLICATIONS_TABLE,
    RESPONSE_LOGS_TABLE,
    UPLOAD_SESSION_FILE_CHUNKS_TABLE,
} from '../tables.ts';
import { foreignKeyConstraintField } from './foreign-key-constraint.ts';

const constraints = {
    applicationId: RESPONSE_LOG_CONSTRAINTS.APPLICATION_ID_FOREIGN_KEY,
    workspaceId: RESPONSE_LOG_CONSTRAINTS.WORKSPACE_ID_FOREIGN_KEY,
    fileId: RESPONSE_LOG_CONSTRAINTS.FILE_ID_FOREIGN_KEY,
};

describe('foreignKeyConstraintField', () => {
    test.each([
        {
            table: APPLICATIONS_TABLE,
            name: APPLICATION_CONSTRAINTS.PRIMARY_KEY,
            error: new UniqueConstraintError({
                parent: Object.assign(new Error('duplicate key'), {
                    sql: '',
                    constraint: APPLICATION_CONSTRAINTS.PRIMARY_KEY,
                }),
            }),
        },
        {
            table: UPLOAD_SESSION_FILE_CHUNKS_TABLE,
            name: UPLOAD_SESSION_FILE_CHUNK_CONSTRAINTS.TOTAL_COMMITTED_OFFSET_VALID,
            error: new DatabaseError(
                Object.assign(new Error('check violation'), {
                    sql: '',
                    constraint: UPLOAD_SESSION_FILE_CHUNK_CONSTRAINTS.TOTAL_COMMITTED_OFFSET_VALID,
                })
            ),
        },
    ])(
        'ignores non-foreign-key failures with matching metadata ($name)',
        ({ table, name, error }) => {
            // ARRANGE
            // ACT
            const actual = foreignKeyConstraintField(error, table, { id: name });

            // ASSERT
            expect(actual).toBeUndefined();
        }
    );

    test('ignores unrelated failures and unknown constraints', () => {
        // ARRANGE
        // ACT
        const actual = foreignKeyConstraintField(
            new Error('not SQL'),
            RESPONSE_LOGS_TABLE,
            constraints
        );

        // ASSERT
        expect(actual).toBeUndefined();
        for (const metadata of [{}, { constraint: 'unknownForeignKey' }]) {
            expect(
                foreignKeyConstraintField(
                    new ForeignKeyConstraintError({
                        parent: Object.assign(new Error('foreign key'), { sql: '', ...metadata }),
                    }),
                    RESPONSE_LOGS_TABLE,
                    constraints
                )
            ).toBeUndefined();
        }
    });

    test.each([
        {
            constraint: RESPONSE_LOG_CONSTRAINTS.APPLICATION_ID_FOREIGN_KEY,
            table: RESPONSE_LOGS_TABLE,
        },
        { constraint: 42, table: 42 },
        {},
    ])('uses driver metadata or Sequelize fallback (%j)', (metadata) => {
        // ARRANGE
        const error = new ForeignKeyConstraintError({
            parent: Object.assign(new Error('foreign key'), { sql: '', ...metadata }),
            index: RESPONSE_LOG_CONSTRAINTS.APPLICATION_ID_FOREIGN_KEY,
            table: RESPONSE_LOGS_TABLE,
        });
        // ACT
        const actual = foreignKeyConstraintField(error, RESPONSE_LOGS_TABLE, constraints);

        // ASSERT
        expect(actual).toBe('applicationId');
    });

    test.each(Object.entries(constraints))('maps the explicit name for %s', (field, constraint) => {
        // ARRANGE
        const error = new ForeignKeyConstraintError({
            parent: Object.assign(new Error('foreign key'), {
                sql: '',
                constraint,
                table: RESPONSE_LOGS_TABLE,
            }),
        });
        // ACT
        const actual = foreignKeyConstraintField(error, RESPONSE_LOGS_TABLE, constraints);

        // ASSERT
        expect(actual).toBe(field);
    });

    test('uses the supplied constraint name independently of table and field spelling', () => {
        // ARRANGE
        const error = new ForeignKeyConstraintError({
            parent: Object.assign(new Error('foreign key'), {
                sql: '',
                table: APPLICATION_TOKENS_TABLE,
                constraint: APPLICATION_TOKEN_CONSTRAINTS.APPLICATION_ID_FOREIGN_KEY,
            }),
        });
        // ACT
        const actual = foreignKeyConstraintField(error, APPLICATION_TOKENS_TABLE, {
            owner: APPLICATION_TOKEN_CONSTRAINTS.APPLICATION_ID_FOREIGN_KEY,
        });

        // ASSERT
        expect(actual).toBe('owner');
    });

    test('rejects matching constraint names from another child table', () => {
        // ARRANGE
        const error = new ForeignKeyConstraintError({
            parent: Object.assign(new Error('foreign key'), {
                sql: '',
                constraint: RESPONSE_LOG_CONSTRAINTS.APPLICATION_ID_FOREIGN_KEY,
                table: 'other',
            }),
        });
        // ACT
        const actual = foreignKeyConstraintField(error, RESPONSE_LOGS_TABLE, constraints);

        // ASSERT
        expect(actual).toBeUndefined();
    });
});
