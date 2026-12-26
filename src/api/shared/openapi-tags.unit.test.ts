import { describe, expect, test } from 'vitest';

import { OPENAPI_TAGS } from './openapi-tags.ts';

describe('OpenAPI tag vocabulary', () => {
    test('provides the shared health tag for documentation', () => {
        // ARRANGE
        // ACT
        // ASSERT
        expect(OPENAPI_TAGS.HEALTH).toBe('health');
    });
});
