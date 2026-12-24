import * as z from 'zod';

import { APPLICATION_MAX_BYTES } from '../../constants/application.constants.ts';
import { APPLICATION_STATUS } from '../../types/application/status.type.ts';
import { IdSchema } from '../id.schema.ts';

export const ApplicationNameSchema = z.string().min(1);
export const ApplicationStatusSchema = z.enum(APPLICATION_STATUS);
const normalizedBytesSchema = z.bigint().nonnegative().max(APPLICATION_MAX_BYTES);
export const ApplicationQuotaBytesSchema = z
    .union([
        z.bigint().nonnegative(),
        z.int().nonnegative().transform(BigInt),
        z.string().regex(/^\d+$/).transform(BigInt),
    ])
    .pipe(normalizedBytesSchema);
export const ApplicationUsedBytesSchema = ApplicationQuotaBytesSchema;
export const ApplicationReservedBytesSchema = ApplicationQuotaBytesSchema;
export const ApplicationCreatedAtSchema = z.date();
export const ApplicationUpdatedAtSchema = z.date();

function hasSafeCounters(properties: { usedBytes: unknown; reservedBytes: unknown }): boolean {
    const used = ApplicationUsedBytesSchema.safeParse(properties.usedBytes);
    const reserved = ApplicationReservedBytesSchema.safeParse(properties.reservedBytes);
    return used.success && reserved.success && used.data <= APPLICATION_MAX_BYTES - reserved.data;
}

export const ApplicationCountersSchema = z
    .object({
        usedBytes: ApplicationUsedBytesSchema,
        reservedBytes: ApplicationReservedBytesSchema,
    })
    .refine(hasSafeCounters, { message: 'Application byte counters exceed the supported range' });

export const ApplicationSchema = ApplicationCountersSchema.safeExtend({
    id: IdSchema,
    name: ApplicationNameSchema,
    status: ApplicationStatusSchema,
    quotaBytes: ApplicationQuotaBytesSchema,
    createdAt: ApplicationCreatedAtSchema,
    updatedAt: ApplicationUpdatedAtSchema,
});

export const ApplicationCreateSchema = z.object({
    name: ApplicationNameSchema,
    status: ApplicationStatusSchema,
    quotaBytes: ApplicationQuotaBytesSchema.optional(),
});

const decimalBytesSchema = z
    .string()
    .regex(/^\d+$/)
    .transform(BigInt)
    .pipe(normalizedBytesSchema)
    .transform((value) => value.toString())
    // Response schema generators need an explicit output type after a transform.
    .pipe(z.string().regex(/^\d+$/));

/** JSON-safe projection; domain entities retain bigint counters and native Date instants. */
export const ApplicationDTOSchema = z
    .object({
        ...ApplicationSchema.shape,
        quotaBytes: decimalBytesSchema,
        usedBytes: decimalBytesSchema,
        reservedBytes: decimalBytesSchema,
        createdAt: z.iso.datetime(),
        updatedAt: z.iso.datetime(),
    })
    .refine(hasSafeCounters, { message: 'Application byte counters exceed the supported range' });

export type Application = z.infer<typeof ApplicationSchema>;
export type ApplicationCreate = z.infer<typeof ApplicationCreateSchema>;
export type ApplicationRecord = z.input<typeof ApplicationSchema>;
export type ApplicationDTOData = z.output<typeof ApplicationDTOSchema>;
