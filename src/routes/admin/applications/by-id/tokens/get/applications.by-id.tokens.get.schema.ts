import * as z from 'zod';

import { createOrderQuerySchema } from '../../../../../../api/schemas/order.schema.ts';
import { createPaginationQuerySchema } from '../../../../../../api/schemas/pagination.schema.ts';
import { ApplicationTokenDTOSchema } from '../../../../../../domain/schemas/application/application-token.schema.ts';
import { IdSchema } from '../../../../../../domain/schemas/id.schema.ts';
import { createPaginatedResponseSchema } from '../../../../../../domain/schemas/pagination.schema.ts';

export const GetAllApplicationTokensByIdRequestQuerySchema = createPaginationQuerySchema({
    order: createOrderQuerySchema(ApplicationTokenDTOSchema.omit({ application: true })).optional(),
}).meta({
    id: 'GetAllApplicationTokensByIdRequestQuerySchema',
    description: 'Query parameters for getting all application tokens by application ID',
});

export const GetAllApplicationTokensByIdPathParametersSchema = z
    .object({
        applicationId: IdSchema,
    })
    .meta({
        id: 'GetAllApplicationTokensByIdPathParametersSchema',
        description: 'Path parameters for getting all application tokens by application ID',
    });

export const GetAllApplicationTokensByIdResponseSchema = createPaginatedResponseSchema(
    ApplicationTokenDTOSchema
).meta({
    id: 'GetAllApplicationTokensByIdResponseSchema',
    description: 'Paginated response for getting all application tokens by application ID',
});
