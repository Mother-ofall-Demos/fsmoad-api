import * as z from 'zod';

export const NonnegativeIntegerStringSchema = z.string().regex(/^\d+$/);

export const PersistedNonnegativeBigIntSchema = z.union([
    z.bigint().nonnegative(),
    NonnegativeIntegerStringSchema.transform(BigInt),
]);
