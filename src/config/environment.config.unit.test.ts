import { describe, expect, test } from 'vitest';

import { resolveEnvironment } from './environment.config.ts';

describe('Production configuration', () => {
    const data = {
        NODE_ENV: 'production',
        POSTGRES_PASSWORD: 'production-fixture-password',
        ADMIN_AUTH_TOKEN: 'production-fixture-token',
    };

    test.each([
        'your-generated-admin-auth-token-here',
        'replace_with_your_generated_admin_token',
        'replace-with-a-dedicated-admin-token',
        ' TEST-ADMIN-TOKEN ',
    ])('rejects the admin placeholder %s', (token) => {
        // ACT
        const result = () =>
            resolveEnvironment({
                env: false,
                dotenv: false,
                data: { ...data, ADMIN_AUTH_TOKEN: token },
            });

        // ASSERT
        expect(result).toThrow('ADMIN_AUTH_TOKEN');
    });

    test.each(['0.0.0.0/0', '::/0', 'loopback', '192.0.2.1/33', '2001:db8::1/129'])(
        'rejects an invalid or unrestricted trusted proxy %s',
        (proxy) => {
            // ACT
            const result = () =>
                resolveEnvironment({
                    env: false,
                    dotenv: false,
                    data: { ...data, SERVER_TRUST_PROXY: proxy },
                });

            // ASSERT
            expect(result).toThrow('SERVER_TRUST_PROXY');
        }
    );

    test('accepts explicit proxy addresses and separate rate budgets', () => {
        // ACT
        const environment = resolveEnvironment({
            env: false,
            dotenv: false,
            data: {
                ...data,
                SERVER_TRUST_PROXY: '192.0.2.1, 2001:db8::/64',
                ADMIN_RATE_LIMIT_MAX: '5',
            },
        });

        // ASSERT
        expect(environment).toMatchObject({ ADMIN_RATE_LIMIT_MAX: 5, HEALTH_RATE_LIMIT_MAX: 120 });
    });
});
