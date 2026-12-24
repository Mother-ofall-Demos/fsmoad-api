import { z } from 'zod';

import {
    createOrderSchema,
    OrderDirectionSchema,
    OrderFieldSchema,
    OrderSchema,
} from '../../domain/schemas/order.schema.ts';

export const OrderQuerySchema = z
    .string()
    .transform((value) =>
        value.split(',').map((clause) => clause.split(':').map((part) => part.trim()))
    )
    .pipe(z.array(z.tuple([OrderFieldSchema, OrderDirectionSchema])).min(1))
    .transform((clauses) => clauses.map(([field, direction]) => ({ field, direction })))
    .pipe(OrderSchema)
    .meta({
        description: 'Sort fields in priority order using field:ASC,field:DESC.',
        example: 'createdAt:DESC,id:ASC',
    });

/** Endpoints supply an explicit public projection so internal columns cannot become sort keys. */
export function createOrderQuerySchema(schema: z.ZodObject) {
    const allowedFields = schema.keyof().options;
    return OrderQuerySchema.pipe(createOrderSchema(allowedFields));
}
