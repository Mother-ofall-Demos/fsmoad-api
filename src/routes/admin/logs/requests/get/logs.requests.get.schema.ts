import { z } from 'zod';

import { createCursorPaginationQuerySchema } from '../../../../../api/schemas/cursor-pagination.schema.ts';
import { createOrderQuerySchema } from '../../../../../api/schemas/order.schema.ts';
import {
    RequestLogDTOSchema,
    RequestLogRecordSchema,
} from '../../../../../domain/schemas/auditing/request.schema.ts';
import { createCursorPaginatedResponseSchema } from '../../../../../domain/schemas/cursor-pagination.schema.ts';
import { IdSchema } from '../../../../../domain/schemas/id.schema.ts';

export const GetAllRequestLogsRequestQuerySchema = createCursorPaginationQuerySchema({
    order: createOrderQuerySchema(
        RequestLogDTOSchema.omit({ application: true, details: true })
    ).optional(),
    qAction: z.string().optional().meta({ description: 'Case-insensitive action substring.' }),
    method: RequestLogRecordSchema.shape.method.optional(),
    endpoint: RequestLogRecordSchema.shape.endpoint.optional(),
    applicationId: IdSchema.optional(),
    dateFrom: z.iso.datetime({ offset: true }).pipe(z.coerce.date()).optional().meta({
        description: 'Inclusive lower timestamp bound in ISO 8601 format.',
    }),
    dateTo: z.iso.datetime({ offset: true }).pipe(z.coerce.date()).optional().meta({
        description: 'Inclusive upper timestamp bound in ISO 8601 format.',
    }),
})
    .strict()
    .meta({
        id: 'GetAllRequestLogsRequestQuerySchema',
        description:
            'Cursor pagination, ordering and filters for request audit logs. Use the cursor log timestamp as cursorCreatedAt.',
    });

export const GetAllRequestLogsResponseSchema = createCursorPaginatedResponseSchema(
    RequestLogDTOSchema
).meta({
    id: 'GetAllRequestLogsResponseSchema',
    description: 'Paginated request audit logs across all applications',
});
