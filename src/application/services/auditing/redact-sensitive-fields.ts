import type { JsonType } from '../../../domain/schemas/json.schema.ts';

const sensitiveFields = new Set([
    'authorization',
    'fsmoadauthenticate',
    'cookie',
    'setcookie',
    'apikey',
    'keyhash',
    'passwordconfirmation',
]);

/** Copy JSON metadata without retaining credential values at any nesting level. */
export function redactSensitiveFields(value: JsonType): JsonType {
    if (Array.isArray(value)) {
        return value.map((item) => redactSensitiveFields(item));
    }
    if (value === null || typeof value !== 'object') {
        return value;
    }

    return Object.fromEntries(
        Object.entries(value).map(([key, item]) => {
            const normalizedKey = key.replaceAll(/[-_]/g, '').toLowerCase();
            const sensitive =
                sensitiveFields.has(normalizedKey) ||
                normalizedKey.endsWith('password') ||
                normalizedKey.endsWith('token') ||
                normalizedKey.endsWith('secret');
            return [key, sensitive ? '[REDACTED]' : redactSensitiveFields(item)];
        })
    );
}
