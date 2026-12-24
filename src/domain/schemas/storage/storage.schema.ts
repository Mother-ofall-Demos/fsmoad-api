import * as z from 'zod';

const bytesSchema = z.bigint().nonnegative();

export const StorageSchema = z
    .object({
        totalQuotaBytes: bytesSchema,
        usedBytes: bytesSchema,
        reservedBytes: bytesSchema,
        sumedUsedBytes: bytesSchema,
    })
    .refine(
        ({ usedBytes, reservedBytes, sumedUsedBytes }) =>
            sumedUsedBytes === usedBytes + reservedBytes,
        {
            path: ['sumedUsedBytes'],
            message: 'sumedUsedBytes must equal usedBytes + reservedBytes',
        }
    );

export const DiskSpaceSchema = z
    .object({
        maximum: bytesSchema,
        available: bytesSchema,
        used: bytesSchema,
    })
    .refine(({ maximum, available, used }) => maximum >= available + used, {
        path: ['used'],
        message: 'used must be less than or equal to maximum - available',
    });

const decimalBytesSchema = z
    .string()
    .regex(/^\d+$/, { abort: true })
    .transform((value) => BigInt(value).toString())
    // Keep the output type explicit for JSON Schema and response serialization.
    .pipe(z.string().regex(/^\d+$/));

/** JSON-safe projection; storage byte counts retain bigint precision in the domain. */
export const StorageDTOSchema = z
    .object({
        totalQuotaBytes: decimalBytesSchema,
        usedBytes: decimalBytesSchema,
        reservedBytes: decimalBytesSchema,
        sumedUsedBytes: decimalBytesSchema,
    })
    .refine(
        ({ usedBytes, reservedBytes, sumedUsedBytes }) =>
            BigInt(sumedUsedBytes) === BigInt(usedBytes) + BigInt(reservedBytes),
        {
            path: ['sumedUsedBytes'],
            message: 'sumedUsedBytes must equal usedBytes + reservedBytes',
        }
    );

export const DiskSpaceDTOSchema = z.object({
    maximum: decimalBytesSchema,
    available: decimalBytesSchema,
    used: decimalBytesSchema,
});

export const UsedStorageDTOSchema = z.object({
    usedBytes: decimalBytesSchema,
});

export const ReservedStorageDTOSchema = z.object({
    reservedBytes: decimalBytesSchema,
});

export const QuotaStorageDTOSchema = z.object({
    quotaBytes: decimalBytesSchema,
});

export type Storage = z.infer<typeof StorageSchema>;
export type DiskSpace = z.infer<typeof DiskSpaceSchema>;
export type StorageDTOData = z.output<typeof StorageDTOSchema>;
export type DiskSpaceDTOData = z.output<typeof DiskSpaceDTOSchema>;
export type UsedStorageDTOData = z.output<typeof UsedStorageDTOSchema>;
export type ReservedStorageDTOData = z.output<typeof ReservedStorageDTOSchema>;
export type QuotaStorageDTOData = z.output<typeof QuotaStorageDTOSchema>;
