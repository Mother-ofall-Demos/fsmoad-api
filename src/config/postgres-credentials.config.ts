import { z } from 'zod';

// Share the production credential policy between API startup and the Sequelize CLI.
export const postgresCredentialsSchema = z
    .object({
        NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
        POSTGRES_PASSWORD: z
            .string()
            .refine((password) => password.trim().length > 0, 'POSTGRES_PASSWORD must not be blank')
            .default('change-me'),
    })
    .refine(
        ({ NODE_ENV, POSTGRES_PASSWORD }) =>
            NODE_ENV !== 'production' || POSTGRES_PASSWORD !== 'change-me',
        {
            path: ['POSTGRES_PASSWORD'],
            message:
                'POSTGRES_PASSWORD must be explicitly set to a non-default value in production',
        }
    );
