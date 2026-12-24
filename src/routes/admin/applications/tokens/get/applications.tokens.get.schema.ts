import { createOrderQuerySchema } from '../../../../../api/schemas/order.schema.ts';
import { createPaginationQuerySchema } from '../../../../../api/schemas/pagination.schema.ts';
import { ApplicationTokenDTOSchema } from '../../../../../domain/schemas/application/application-token.schema.ts';
import { createPaginatedResponseSchema } from '../../../../../domain/schemas/pagination.schema.ts';

export const GetAllApplicationTokensRequestQuerySchema = createPaginationQuerySchema({
    order: createOrderQuerySchema(ApplicationTokenDTOSchema.omit({ application: true })).optional(),
}).meta({
    id: 'GetAllApplicationTokensRequestQuerySchema',
    description: 'Pagination and ordering for application tokens across all applications',
});

export const GetAllApplicationTokensResponseSchema = createPaginatedResponseSchema(
    ApplicationTokenDTOSchema
).meta({
    id: 'GetAllApplicationTokensResponseSchema',
    description: 'Paginated public token metadata across all applications and lifecycle states',
});
