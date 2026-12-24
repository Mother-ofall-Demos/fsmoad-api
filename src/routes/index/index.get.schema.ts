import * as z from 'zod';

export const GetIndexResponseSchema = z
    .object({
        message: z.string(),
    })
    .meta({
        id: 'GetIndexResponse',
        description: 'Response schema for the index route',
    });
