import * as z from 'zod';

export const FileNameConflictQuerySchema = z.object({
    autoConfigName: z
        .enum(['true', 'false'])
        .default('false')
        .transform((value) => value === 'true')
        .meta({
            description:
                'When true, retry a duplicate name with a four-digit suffix. Otherwise return a conflict.',
        }),
});
