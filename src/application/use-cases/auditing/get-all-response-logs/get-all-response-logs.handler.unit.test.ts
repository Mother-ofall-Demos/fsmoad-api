import { describe, expect, test } from 'vitest';

import { createResponseLog } from '../../../../../test/helpers/factories/response-log.helper.ts';
import { createGetAllResponseLogsFixture } from '../../../../../test/helpers/fixtures/auditing/handlers.helper.ts';
import {
    createCursorPaginatedResult,
    createCursorPagination,
} from '../../../../domain/shared/cursor-pagination.ts';
import { toResponseLogDTO } from '../../../dtos/auditing/response-log.dto.ts';

describe('GetAllResponseLogsHandler', () => {
    test('converts filters to value objects and returns response DTOs with exact content lengths', async () => {
        // ARRANGE
        const { getAllForAdmin, handler } = createGetAllResponseLogsFixture();
        const log = createResponseLog();
        const pagination = createCursorPagination({
            limit: 1,
            cursorId: log.id.value,
            cursorCreatedAt: log.timestamp,
            direction: 'previous',
            order: [{ field: 'contentLength', direction: 'DESC' }],
        });
        const boundary = { id: log.id.value, createdAt: log.timestamp.toISOString() };
        const page = createCursorPaginatedResult(
            [log],
            { hasNext: true, hasPrevious: true, next: boundary, previous: boundary },
            pagination
        );
        const dateFrom = new Date('2026-12-16T00:00:00.000Z');
        const dateTo = new Date('2026-12-17T00:00:00.000Z');
        getAllForAdmin.mockResolvedValue(page);

        // ACT
        const result = await handler.execute({
            pagination,
            filters: {
                qMessage: ' FILE ',
                method: log.method.value,
                endpoint: log.endpoint.value,
                applicationId: log.applicationId!.value.toUpperCase(),
                workspaceId: log.workspaceId!.value.toUpperCase(),
                fileId: log.fileId!.value.toUpperCase(),
                level: log.level.value,
                statusCode: log.statusCode.value,
                dateFrom,
                dateTo,
            },
        });

        // ASSERT

        expect(result).toEqual({ data: [toResponseLogDTO(log)], pagination: page.pagination });
        expect(result.data[0]?.contentLength).toBe('9007199254740993');
    });

    test('lists globally when filters are omitted and retains logs without related resources', async () => {
        // ARRANGE
        const { getAllForAdmin, handler } = createGetAllResponseLogsFixture();
        const log = createResponseLog({ applicationId: null, workspaceId: null, fileId: null });
        const page = createCursorPaginatedResult(
            [log],
            { hasNext: false, hasPrevious: false, next: null, previous: null },
            createCursorPagination()
        );
        getAllForAdmin.mockResolvedValue(page);

        // ACT
        const actual = await handler.execute({ pagination: {} });

        // ASSERT
        expect(actual).toEqual({
            data: [toResponseLogDTO(log)],
            pagination: page.pagination,
        });
    });
});
