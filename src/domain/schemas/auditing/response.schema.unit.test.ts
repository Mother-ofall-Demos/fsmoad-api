import { describe, expect, test } from 'vitest';

import { createResponseLogRecord } from '../../../../test/helpers/factories/response-log.helper.ts';
import { ResponseLogDTOSchema, ResponseLogRecordSchema } from './response.schema.ts';

describe('response log schemas', () => {
    test('validates persisted metadata and canonicalizes identities and endpoints', () => {
        // ARRANGE
        const record = createResponseLogRecord();
        // ACT
        const actual = ResponseLogRecordSchema.parse({
            ...record,
            id: record.id.toUpperCase(),
            applicationId: record.applicationId?.toUpperCase(),
            workspaceId: record.workspaceId?.toUpperCase(),
            fileId: record.fileId?.toUpperCase(),
            endpoint: ` ${record.endpoint} `,
            application: { ignored: true },
        });

        // ASSERT
        expect(actual).toEqual(record);
    });

    test.each(['applicationId', 'workspaceId', 'fileId'] as const)(
        'accepts a null %s independently',
        (field) => {
            // ARRANGE
            const record = createResponseLogRecord({ [field]: null });
            // ACT
            const actual = ResponseLogRecordSchema.parse(record);

            // ASSERT
            expect(actual).toEqual(record);
        }
    );

    test.each(['0', '9007199254740993', (2n ** 128n).toString()])(
        'preserves an exact decimal content length: %s',
        (contentLength) => {
            // ARRANGE
            // ACT
            const actual = ResponseLogRecordSchema.parse(
                createResponseLogRecord({ contentLength })
            ).contentLength;

            // ASSERT
            expect(actual).toBe(contentLength);
        }
    );

    test.each([
        { id: 'invalid' },
        { requestId: 'invalid' },
        { applicationId: 'invalid' },
        { workspaceId: 'invalid' },
        { fileId: 'invalid' },
        { method: 'get' },
        { endpoint: 'files' },
        { level: 'warning' },
        { statusCode: 99 },
        { statusCode: 600 },
        { responseTime: -1 },
        { responseTime: Number.POSITIVE_INFINITY },
        { responseTime: Number.NaN },
        { contentLength: '-1' },
        { contentLength: '1.5' },
        { contentLength: 'NaN' },
        { contentLength: 9_007_199_254_740_992 },
        { contentLength: 1n },
        { contentType: '' },
        { message: '' },
        { timestamp: new Date('invalid') },
        { timestamp: '2026-12-16T10:00:00.000Z' },
    ])('rejects invalid persistence values: %o', (invalid) => {
        // ARRANGE
        // ACT
        const actual = ResponseLogRecordSchema.safeParse({
            ...createResponseLogRecord(),
            ...invalid,
        }).success;

        // ASSERT
        expect(actual).toBe(false);
    });

    test('requires every persisted field, including nullable foreign keys', () => {
        // ARRANGE
        // ACT
        // ASSERT
        for (const field of Object.keys(ResponseLogRecordSchema.shape)) {
            const record = createResponseLogRecord();
            Reflect.deleteProperty(record, field);
            expect(ResponseLogRecordSchema.safeParse(record).success).toBe(false);
        }
    });

    test('projects relations and an ISO timestamp without persistence foreign keys', () => {
        // ARRANGE
        const record = createResponseLogRecord();
        const dto = {
            ...record,
            timestamp: record.timestamp.toISOString(),
            application: null,
            workspace: null,
            file: null,
        };
        // ACT
        const parsed = ResponseLogDTOSchema.parse(dto);
        // ASSERT
        expect(parsed).toMatchObject({
            timestamp: '2026-12-16T10:00:00.000Z',
            contentLength: '9007199254740993',
        });

        for (const field of ['applicationId', 'workspaceId', 'fileId'])
            expect(parsed).not.toHaveProperty(field);
        expect(
            ResponseLogDTOSchema.safeParse({ ...dto, timestamp: record.timestamp }).success
        ).toBe(false);
        for (const field of ['application', 'workspace', 'file']) {
            expect(ResponseLogDTOSchema.safeParse({ ...dto, [field]: {} }).success).toBe(false);
        }
    });
});
