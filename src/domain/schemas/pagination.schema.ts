import { z } from 'zod';

import { OrderSchema } from './order.schema.ts';

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_LIMIT = 20;
export const MAX_PAGE_LIMIT = 100;

export const PaginationSchema = z
    .object({
        page: z.int().min(1).default(DEFAULT_PAGE),
        limit: z.int().min(1).max(MAX_PAGE_LIMIT).default(DEFAULT_PAGE_LIMIT),
        order: OrderSchema.optional(),
    })
    .refine(({ page, limit }) => Number.isSafeInteger((page - 1) * limit), {
        path: ['page'],
        message: 'The requested pagination offset is too large',
    });

export const PaginationMetadataSchema = z
    .object({
        page: z.int().min(1),
        limit: z.int().min(1).max(MAX_PAGE_LIMIT),
        totalPages: z.int().min(0),
        totalRecords: z.int().min(0),
        hasNext: z.boolean(),
        hasPrevious: z.boolean(),
    })
    .meta({ id: 'PaginationMetadata' });

export type PaginationInput = z.input<typeof PaginationSchema>;
export type Pagination = z.output<typeof PaginationSchema>;
export type PaginationMetadata = z.infer<typeof PaginationMetadataSchema>;

export interface PaginatedResult<TItem> {
    data: TItem[];
    pagination: PaginationMetadata;
}

/** Reusable collection data shape; route-specific response definitions compose it. */
export function createPaginatedResponseSchema<TSchema extends z.ZodType>(itemSchema: TSchema) {
    return z.object({ data: z.array(itemSchema), pagination: PaginationMetadataSchema });
}
