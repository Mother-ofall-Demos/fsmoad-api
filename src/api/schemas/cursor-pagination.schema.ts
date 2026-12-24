import { z } from 'zod';

import { CursorPaginationSchema } from '../../domain/schemas/cursor-pagination.schema.ts';
import { OrderQuerySchema } from './order.schema.ts';

/** HTTP coercion composes the domain's cursor validation, defaults, and bounds. */
const cursorPaginationQuerySchema = z
    .object({
        cursorId: CursorPaginationSchema.shape.cursorId,
        cursorCreatedAt: z.iso.datetime({ offset: true }).pipe(z.coerce.date()).optional(),
        direction: CursorPaginationSchema.shape.direction,
        limit: z.coerce.number().optional().pipe(CursorPaginationSchema.shape.limit),
        order: OrderQuerySchema.optional(),
    })
    .superRefine((pagination, context) => {
        const parsed = CursorPaginationSchema.safeParse(pagination);
        if (!parsed.success) {
            for (const issue of parsed.error.issues) {
                context.addIssue({ ...issue });
            }
        }
    });

/** Add filters or restrict ordering without losing cursor validation and defaults. */
export function createCursorPaginationQuerySchema<TShape extends z.ZodRawShape>(
    shape: z.SafeExtendShape<typeof cursorPaginationQuerySchema.shape, TShape>
) {
    return cursorPaginationQuerySchema.safeExtend<TShape>(shape);
}

export const CursorPaginationQuerySchema = createCursorPaginationQuerySchema({}).meta({
    id: 'CursorPaginationQuery',
});
