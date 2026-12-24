import { z } from 'zod';

export const ORDER_DIRECTIONS = { ASC: 'ASC', DESC: 'DESC' } as const;

export const OrderDirectionSchema = z.enum(ORDER_DIRECTIONS);
export const OrderFieldSchema = z.string().regex(/^[A-Za-z_]\w*$/, {
    message: 'Order fields must be column names',
});
export const OrderClauseSchema = z.object({
    field: OrderFieldSchema,
    direction: OrderDirectionSchema,
});
export const OrderSchema = z
    .array(OrderClauseSchema)
    .min(1)
    .refine((order) => new Set(order.map(({ field }) => field)).size === order.length, {
        message: 'Order fields must not be repeated',
    });

export type OrderDirection = z.infer<typeof OrderDirectionSchema>;
export type OrderClause = z.infer<typeof OrderClauseSchema>;

/** Shared by domain callers, persistence adapters, and HTTP query schemas. */
export function createOrderSchema(allowedFields: readonly string[]) {
    return OrderSchema.refine(
        (order) => order.every(({ field }) => allowedFields.includes(field)),
        { message: `Order fields must be one of: ${allowedFields.join(', ')}` }
    );
}
