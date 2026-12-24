import * as z from 'zod';

export const EndpointSchema = z
    .string()
    .trim()
    .min(1)
    .regex(/^(?:\/\S*|\*)$/);
