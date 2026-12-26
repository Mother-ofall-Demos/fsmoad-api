import { describe, expect, test } from 'vitest';

import type { JsonType } from '../../../domain/schemas/json.schema.ts';
import { redactSensitiveFields } from './redact-sensitive-fields.ts';

describe('redactSensitiveFields', () => {
    test('redacts nested credentials across naming styles without mutating input', () => {
        // ARRANGE
        const credential = 'sensitive-test-value';
        const input: JsonType = {
            name: 'Documents',
            Authorization: 'Bearer credential',
            'fsmoad-authenticate': 'Bearer credential',
            api_key: 'credential',
            nested: [
                { currentPassword: credential, password_confirmation: credential },
                { access_token: 'credential', clientSecret: 'credential', keyHash: 'credential' },
                { cookie: 'credential', 'set-cookie': 'credential' },
                { enabled: true, count: 2, empty: null },
            ],
        };
        const original = structuredClone(input);

        // ACT
        const actual = redactSensitiveFields(input);

        // ASSERT
        expect(actual).toEqual({
            name: 'Documents',
            Authorization: '[REDACTED]',
            'fsmoad-authenticate': '[REDACTED]',
            api_key: '[REDACTED]',
            nested: [
                { currentPassword: '[REDACTED]', password_confirmation: '[REDACTED]' },
                { access_token: '[REDACTED]', clientSecret: '[REDACTED]', keyHash: '[REDACTED]' },
                { cookie: '[REDACTED]', 'set-cookie': '[REDACTED]' },
                { enabled: true, count: 2, empty: null },
            ],
        });
        expect(input).toEqual(original);
    });
});
