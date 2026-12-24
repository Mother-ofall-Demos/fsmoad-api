import { z } from 'zod';

import { IdSchema } from './id.schema.ts';
import { OrderSchema } from './order.schema.ts';

export const CURSOR_DIRECTIONS = { NEXT: 'next', PREVIOUS: 'previous' } as const;
export const DEFAULT_CURSOR_DIRECTION = CURSOR_DIRECTIONS.NEXT;
export const DEFAULT_CURSOR_LIMIT = 20;
export const MAX_CURSOR_LIMIT = 100;

export const CursorDirectionSchema = z.enum(CURSOR_DIRECTIONS);

/** JSON-safe cursor positions; persistence callers may supply native Date instants. */
export const PaginationCursorSchema = z
    .object({
        id: IdSchema,
        createdAt: z
            .union([z.date(), z.iso.datetime()])
            .transform((value) => (value instanceof Date ? value.toISOString() : value))
            .pipe(z.iso.datetime()),
    })
    .meta({ id: 'PaginationCursor' });

export const CursorPaginationSchema = z
    .object({
        cursorId: IdSchema.optional(),
        cursorCreatedAt: z.date().optional(),
        direction: CursorDirectionSchema.default(DEFAULT_CURSOR_DIRECTION),
        limit: z.int().min(1).max(MAX_CURSOR_LIMIT).default(DEFAULT_CURSOR_LIMIT),
        order: OrderSchema.optional(),
    })
    .superRefine(({ cursorId, cursorCreatedAt }, context) => {
        if ((cursorId === undefined) !== (cursorCreatedAt === undefined)) {
            context.addIssue({
                code: 'custom',
                path: [cursorId === undefined ? 'cursorId' : 'cursorCreatedAt'],
                message: 'cursorId and cursorCreatedAt must be provided together',
            });
        }
    });

export const CursorPaginationMetadataSchema = z
    .object({
        limit: z.int().min(1).max(MAX_CURSOR_LIMIT),
        hasNext: z.boolean(),
        hasPrevious: z.boolean(),
        next: PaginationCursorSchema.nullable(),
        previous: PaginationCursorSchema.nullable(),
    })
    .refine(({ hasNext, next }) => hasNext || next === null, {
        path: ['next'],
        message: 'next must be null when hasNext is false',
    })
    .refine(({ hasPrevious, previous }) => hasPrevious || previous === null, {
        path: ['previous'],
        message: 'previous must be null when hasPrevious is false',
    })
    .meta({ id: 'CursorPaginationMetadata' });

export type CursorDirection = z.infer<typeof CursorDirectionSchema>;
export type CursorPaginationInput = z.input<typeof CursorPaginationSchema>;
export type CursorPagination = z.output<typeof CursorPaginationSchema>;
export type CursorPaginationMetadata = z.infer<typeof CursorPaginationMetadataSchema>;
export type PaginationCursor = z.output<typeof PaginationCursorSchema>;

export interface CursorPaginatedResult<TItem> {
    data: TItem[];
    pagination: CursorPaginationMetadata;
}

/** Collection schema for endpoints that opt into cursor pagination. */
export function createCursorPaginatedResponseSchema<TSchema extends z.ZodType>(
    itemSchema: TSchema
) {
    return z.object({ data: z.array(itemSchema), pagination: CursorPaginationMetadataSchema });
}
