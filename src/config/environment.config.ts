import { readFileSync } from 'node:fs';
import { isIP } from 'node:net';

import { parse } from 'dotenv';
import { z } from 'zod';

import { parseByteSize } from '../domain/shared/byte-size.ts';
import { postgresCredentialsSchema } from './postgres-credentials.config.ts';

export interface EnvironmentOptions {
    data?: Record<string, unknown>;
    dotenv?: boolean;
    env?: boolean;
}

// Convert environment strings before Zod validates numeric ranges; blank strings remain invalid.
function environmentNumber(schema: z.ZodNumber) {
    return z.preprocess(
        (value) => (typeof value === 'string' && value.trim() !== '' ? Number(value) : value),
        schema
    );
}

// Boolean('false') is true, so accept only explicit true/false strings or actual booleans.
const environmentBoolean = z.preprocess((value) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
}, z.boolean());

const adminPlaceholders = new Set([
    'your-generated-admin-auth-token-here',
    'replace_with_your_generated_admin_token',
    'replace-with-a-dedicated-admin-token',
    'test-admin-token',
    'change-me',
    'changeme',
]);

function isProxyAddress(value: string) {
    const [address, prefix, extra] = value.split('/');
    const family = isIP(address!);
    if (!family || extra !== undefined) return false;
    if (prefix === undefined) return true;
    return /^[1-9]\d{0,2}$/.test(prefix) && Number(prefix) <= (family === 4 ? 32 : 128);
}

// Validation, coercion, defaults, and TypeScript types all come directly from this Zod schema.
export const environmentSchema = postgresCredentialsSchema
    .safeExtend({
        ADMIN_AUTH_TOKEN: z
            .string()
            .refine((token) => token.trim().length > 0, 'ADMIN_AUTH_TOKEN must not be blank'),
        APPLICATION_NAME: z.string().min(1).default('FSMOAD Api (Files API)'),
        APPLICATION_PROVIDER: z.string().min(1).default('Mother ofall Demos'),
        HOME_PAGE_URL: z.string().min(1).default('https://motherofalldemos.net'),
        SERVER_HOST: z.string().min(1).default('0.0.0.0'),
        SERVER_PORT: environmentNumber(z.number().int().min(0).max(65_535)).default(8080),
        LOG_LEVEL: z
            .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
            .default('info'),
        LOG_DIRECTORY: z.string().trim().min(1).default('logs'),
        SERVER_BODY_LIMIT: environmentNumber(z.number().int().positive()).default(10 * 1024 * 1024),
        STORAGE_PATH: z.string().trim().min(1).default('srv/file-storage'),
        STORAGE_QUOTA: z
            .string()
            .trim()
            .default('*')
            .transform((value) => value || '*')
            .refine((value) => {
                if (value === '*') return true;
                try {
                    parseByteSize(value);
                    return true;
                } catch {
                    return false;
                }
            }, 'STORAGE_QUOTA must be * or a nonnegative byte size such as 10GB'),
        SERVER_REQUEST_TIMEOUT_MS: environmentNumber(z.number().int().nonnegative()).default(
            120_000
        ),
        // Trust only explicitly configured proxy addresses/CIDRs, regardless of NODE_ENV.
        SERVER_TRUST_PROXY: z
            .string()
            .default('')
            .refine(
                (value) =>
                    value
                        .split(',')
                        .map((entry) => entry.trim())
                        .filter(Boolean)
                        .every((entry) => isProxyAddress(entry)),
                'Use trusted proxy IPs or specific CIDRs'
            ),
        // Empty disables browser access; '*' explicitly enables public, non-credentialed access.
        CORS_ORIGINS: z.string().default(''),
        RATE_LIMIT_MAX: environmentNumber(z.number().int().positive()).default(1000),
        ADMIN_RATE_LIMIT_MAX: environmentNumber(z.number().int().positive()).default(60),
        HEALTH_RATE_LIMIT_MAX: environmentNumber(z.number().int().positive()).default(120),
        RATE_LIMIT_WINDOW_MS: environmentNumber(z.number().int().positive()).default(60_000),
        SWAGGER_ENABLED: environmentBoolean.default(false),
        SWAGGER_ROUTE_PREFIX: z
            .string()
            .regex(/^\/[a-z0-9/_-]+$/i)
            .default('/documentation'),
        UNDER_PRESSURE_MAX_EVENT_LOOP_DELAY: environmentNumber(z.number().nonnegative()).default(
            1000
        ),
        UNDER_PRESSURE_MAX_EVENT_LOOP_UTILIZATION: environmentNumber(
            z.number().min(0).max(1)
        ).default(0.98),
        // Memory budgets depend on deployment size; zero disables a memory threshold.
        UNDER_PRESSURE_MAX_HEAP_BYTES: environmentNumber(z.number().int().nonnegative()).default(0),
        UNDER_PRESSURE_MAX_RSS_BYTES: environmentNumber(z.number().int().nonnegative()).default(0),
        UNDER_PRESSURE_RETRY_AFTER: environmentNumber(z.number().int().positive()).default(10),
        POSTGRES_HOST: z.string().min(1).default('localhost'),
        POSTGRES_PORT: environmentNumber(z.number().int().min(1).max(65_535)).default(5432),
        POSTGRES_USER: z.string().min(1).default('files_api'),
        POSTGRES_DB: z.string().min(1).default('files_api'),
        DB_LOGGING: environmentBoolean.default(false),
    })
    .refine(
        ({ NODE_ENV, ADMIN_AUTH_TOKEN }) =>
            NODE_ENV !== 'production' ||
            !adminPlaceholders.has(ADMIN_AUTH_TOKEN.trim().toLowerCase()),
        {
            path: ['ADMIN_AUTH_TOKEN'],
            message: 'Generate a production admin token with npm run generate:token:admin',
        }
    );

export type EnvironmentConfig = z.infer<typeof environmentSchema>;

function readEnvironmentFile(): Record<string, string> {
    try {
        // Parse without modifying process.env; synchronous loading keeps buildApp synchronous.
        return parse(readFileSync('.env', 'utf8'));
    } catch (error) {
        // A missing .env is optional, while unreadable files must still fail configuration loading.
        if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return {};
        throw error;
    }
}

export function resolveEnvironment(options: EnvironmentOptions = {}): EnvironmentConfig {
    // Resolve and validate once so Fastify and its plugins consume the same immutable snapshot.
    return Object.freeze(
        environmentSchema.parse({
            ...(options.dotenv === false ? {} : readEnvironmentFile()),
            ...(options.env === false ? {} : process.env),
            ...options.data,
        })
    );
}
