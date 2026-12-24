import { DomainError } from '../errors/domain.error.ts';
import { createOrderSchema, type OrderClause, OrderSchema } from '../schemas/order.schema.ts';

/** Column identifiers only; the persistence adapter also supplies its attribute allowlist. */
export function validateOrder(
    order: readonly OrderClause[],
    allowedFields?: readonly string[]
): void {
    const schema = allowedFields === undefined ? OrderSchema : createOrderSchema(allowedFields);
    if (!schema.safeParse(order).success) throw new DomainError('Invalid ordering');
}
