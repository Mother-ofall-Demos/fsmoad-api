import { describe, expect, test } from 'vitest';

import {
    GetAllResponseLogsRequestQuerySchema,
    GetAllResponseLogsResponseSchema,
} from './logs.responses.get.schema.ts';

const cursorId = '9b376e46-c2fc-4f75-a224-5e11f8cf0601';
const cursorCreatedAt = '2026-12-16T12:00:00+02:00';

describe('response log cursor pagination schemas', () => {
    test('parses cursor parameters, ordering, status codes, and timestamp filters', () => {
        // ARRANGE
        // ACT
        const actual = GetAllResponseLogsRequestQuerySchema.parse({});

        // ASSERT
        expect(actual).toEqual({
            direction: 'next',
            limit: 20,
        });
        expect(
            GetAllResponseLogsRequestQuerySchema.parse({
                cursorId,
                cursorCreatedAt,
                direction: 'previous',
                limit: '10',
                order: 'timestamp:DESC,contentLength:ASC',
                statusCode: '200',
                level: 'info',
                dateFrom: '2026-12-16T00:00:00Z',
                dateTo: '2026-12-17T00:00:00Z',
            })
        ).toEqual({
            cursorId,
            cursorCreatedAt: new Date('2026-12-16T10:00:00Z'),
            direction: 'previous',
            limit: 10,
            order: [
                { field: 'timestamp', direction: 'DESC' },
                { field: 'contentLength', direction: 'ASC' },
            ],
            statusCode: 200,
            level: 'info',
            dateFrom: new Date('2026-12-16T00:00:00Z'),
            dateTo: new Date('2026-12-17T00:00:00Z'),
        });
    });

    test.each([
        { page: '1' },
        { page: '2', cursorId, cursorCreatedAt },
        { cursorId },
        { cursorCreatedAt },
        { cursorId: 'invalid', cursorCreatedAt },
        { cursorId, cursorCreatedAt: '2026-12-16' },
        { direction: 'backward' },
        { limit: '0' },
        { limit: '101' },
        { statusCode: '600' },
        { statusCode: 'invalid' },
        { level: 'INFO' },
        { order: 'application:ASC' },
        { order: 'workspace:ASC' },
        { order: 'file:ASC' },
        { order: 'id:ASC,id:DESC' },
        { dateFrom: 'invalid' },
        { dateTo: 'invalid' },
    ])('rejects invalid filters, cursors, and page pagination (%j)', (input) => {
        // ARRANGE
        // ACT
        const actual = GetAllResponseLogsRequestQuerySchema.safeParse(input).success;

        // ASSERT
        expect(actual).toBe(false);
    });

    test('requires the complete cursor metadata in collection responses', () => {
        // ARRANGE
        const result = {
            data: [],
            pagination: {
                limit: 20,
                hasNext: false,
                hasPrevious: false,
                next: null,
                previous: null,
            },
        };
        // ACT
        const actual = GetAllResponseLogsResponseSchema.parse(result);

        // ASSERT
        expect(actual).toEqual(result);
        expect(
            GetAllResponseLogsResponseSchema.safeParse({
                data: [],
                pagination: { page: 1, limit: 20, totalRecords: 0, totalPages: 0 },
            }).success
        ).toBe(false);
    });
});
