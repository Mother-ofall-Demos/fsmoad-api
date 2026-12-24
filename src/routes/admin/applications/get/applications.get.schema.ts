import { z } from 'zod';

import { createOrderQuerySchema } from '../../../../api/schemas/order.schema.ts';
import { createPaginationQuerySchema } from '../../../../api/schemas/pagination.schema.ts';
import {
    ApplicationDTOSchema,
    ApplicationStatusSchema,
} from '../../../../domain/schemas/application/application.schema.ts';
import { createPaginatedResponseSchema } from '../../../../domain/schemas/pagination.schema.ts';

export const GetAllApplicationsRequestQuerySchema = createPaginationQuerySchema({
    order: createOrderQuerySchema(ApplicationDTOSchema).optional(),
    status: ApplicationStatusSchema.or(z.literal('*')).optional(),
}).meta({
    id: 'GetAllApplicationsRequestQuerySchema',
    description: 'Query parameters for getting all applications',
});

export const GetAllApplicationsResponseSchema = createPaginatedResponseSchema(
    ApplicationDTOSchema
).meta({
    id: 'GetAllApplicationsResponseSchema',
    description: 'Response schema for getting all applications',
});
