import { z } from 'zod';

import { createCursorPaginationQuerySchema } from '../../../../../api/schemas/cursor-pagination.schema.ts';
import { createOrderQuerySchema } from '../../../../../api/schemas/order.schema.ts';
import {
    ResponseLogDTOSchema,
    ResponseLogRecordSchema,
} from '../../../../../domain/schemas/auditing/response.schema.ts';
import { createCursorPaginatedResponseSchema } from '../../../../../domain/schemas/cursor-pagination.schema.ts';
import { IdSchema } from '../../../../../domain/schemas/id.schema.ts';

export const GetAllResponseLogsRequestQuerySchema = createCursorPaginationQuerySchema({
    order: createOrderQuerySchema(
        ResponseLogDTOSchema.omit({ application: true, workspace: true, file: true })
    ).optional(),
    qMessage: z.string().optional().meta({ description: 'Case-insensitive message substring.' }),
    method: ResponseLogRecordSchema.shape.method.optional(),
    endpoint: ResponseLogRecordSchema.shape.endpoint.optional(),
    applicationId: IdSchema.optional(),
    workspaceId: IdSchema.optional(),
    fileId: IdSchema.optional(),
    level: ResponseLogRecordSchema.shape.level.optional(),
    statusCode: z.coerce.number().pipe(ResponseLogRecordSchema.shape.statusCode).optional(),
    dateFrom: z.iso.datetime({ offset: true }).pipe(z.coerce.date()).optional().meta({
        description: 'Inclusive lower timestamp bound in ISO 8601 format.',
    }),
    dateTo: z.iso.datetime({ offset: true }).pipe(z.coerce.date()).optional().meta({
        description: 'Inclusive upper timestamp bound in ISO 8601 format.',
    }),
})
    .strict()
    .meta({
        id: 'GetAllResponseLogsRequestQuerySchema',
        description:
            'Cursor pagination, ordering and filters for response audit logs. Use the cursor log timestamp as cursorCreatedAt.',
    });

export const GetAllResponseLogsResponseSchema = createCursorPaginatedResponseSchema(
    ResponseLogDTOSchema
).meta({
    id: 'GetAllResponseLogsResponseSchema',
    description: 'Paginated response audit logs across all applications',
});
