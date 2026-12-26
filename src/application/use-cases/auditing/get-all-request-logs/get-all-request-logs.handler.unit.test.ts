import { describe, expect, test } from 'vitest';

import { createRequestLog } from '../../../../../test/helpers/factories/request-log.helper.ts';
import { createGetAllRequestLogsFixture } from '../../../../../test/helpers/fixtures/auditing/handlers.helper.ts';
import {
    createCursorPaginatedResult,
    createCursorPagination,
} from '../../../../domain/shared/cursor-pagination.ts';
import { toRequestLogDTO } from '../../../dtos/auditing/request-log.dto.ts';

describe('GetAllRequestLogsHandler', () => {
    test('converts exact-match filters to value objects and maps the paginated logs to DTOs', async () => {
        // ARRANGE
        const { getAllForAdmin, handler } = createGetAllRequestLogsFixture();
        const log = createRequestLog();
        const pagination = createCursorPagination({
            cursorId: log.id.value,
            cursorCreatedAt: log.timestamp,
            direction: 'previous',
            limit: 1,
            order: [{ field: 'action', direction: 'ASC' }],
        });
        const page = createCursorPaginatedResult(
            [log],
            {
                hasNext: true,
                hasPrevious: true,
                next: { id: log.id.value, createdAt: log.timestamp.toISOString() },
                previous: { id: log.id.value, createdAt: log.timestamp.toISOString() },
            },
            pagination
        );
        const dateFrom = new Date('2026-12-16T00:00:00.000Z');
        const dateTo = new Date('2026-12-17T00:00:00.000Z');
        getAllForAdmin.mockResolvedValue(page);

        // ACT
        const result = await handler.execute({
            pagination,
            filters: {
                qAction: ' FILE ',
                method: log.method.value,
                endpoint: log.endpoint.value,
                applicationId: log.applicationId!.value.toUpperCase(),
                dateFrom,
                dateTo,
            },
        });

        // ASSERT

        expect(result).toEqual({ data: [toRequestLogDTO(log)], pagination: page.pagination });
    });

    test('lists logs globally when filters are omitted, including logs without an application', async () => {
        // ARRANGE
        const { getAllForAdmin, handler } = createGetAllRequestLogsFixture();
        const log = createRequestLog({ applicationId: null });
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
            data: [toRequestLogDTO(log)],
            pagination: page.pagination,
        });
    });
});
