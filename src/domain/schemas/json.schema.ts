import * as z from 'zod';

export const JsonSchema = z.json();
export type JsonType = z.infer<typeof JsonSchema>;
