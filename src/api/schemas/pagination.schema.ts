import { z } from 'zod';

import { PaginationSchema } from '../../domain/schemas/pagination.schema.ts';
import { OrderQuerySchema } from './order.schema.ts';

/** Query-string coercion stays at the HTTP boundary; offset validation applies here too. */
const paginationQuerySchema = z
    .object({
        page: z.coerce.number().optional().pipe(PaginationSchema.shape.page),
        limit: z.coerce.number().optional().pipe(PaginationSchema.shape.limit),
        order: OrderQuerySchema.optional(),
    })
    .superRefine((pagination, context) => {
        const parsed = PaginationSchema.safeParse(pagination);
        if (!parsed.success) {
            for (const issue of parsed.error.issues) {
                context.addIssue({ ...issue });
            }
        }
    });

/** Add query fields or narrow ordering while preserving pagination defaults and refinements. */
export function createPaginationQuerySchema<TShape extends z.ZodRawShape>(
    shape: z.SafeExtendShape<typeof paginationQuerySchema.shape, TShape>
) {
    return paginationQuerySchema.safeExtend<TShape>(shape);
}

export const PaginationQuerySchema = createPaginationQuerySchema({}).meta({
    id: 'PaginationQuery',
});
