import { describe, expect, test } from 'vitest';

import { SUPPORTED_FASTIFY_VERSIONS } from './fastify-versions.ts';

describe('Fastify compatibility', () => {
    test('targets the supported Fastify major version', () => {
        // ARRANGE
        // ACT
        // ASSERT
        expect(SUPPORTED_FASTIFY_VERSIONS).toBe('5.x');
    });
});
