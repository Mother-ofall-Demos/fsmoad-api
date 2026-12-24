import { z } from 'zod';

// Reuse the Zod object directly; its metadata supplies the OpenAPI component name and references.
export const apiErrorSchema = z
    .object({
        statusCode: z.number().int().min(400).max(599),
        error: z.string(),
        message: z.string(),
        requestId: z.string(),
    })
    .meta({ id: 'ApiError' });

export const ErrorResponseSchema = z
    .object({
        message: z.string(),
    })
    .meta({
        id: 'ErrorResponse',
        description: 'Standard error response',
    });

export type ApiErrorResponse = z.infer<typeof apiErrorSchema>;
