import { describe, expect, test } from 'vitest';

import { DomainError } from '../errors/domain.error.ts';
import { validateOrder } from './order.ts';

describe('validateOrder', () => {
    test('accepts validated ordering with and without an allowlist', () => {
        // ARRANGE
        // ACT
        const actual = validateOrder([{ field: 'id', direction: 'ASC' }]);

        // ASSERT
        expect(actual).toBeUndefined();
        expect(validateOrder([{ field: 'id', direction: 'DESC' }], ['id'])).toBeUndefined();
    });
    test('rejects fields outside the public allowlist', () => {
        // ARRANGE
        // ACT
        const act = validateOrder.bind(undefined, [{ field: 'secret', direction: 'ASC' }], ['id']);

        // ASSERT
        expect(act).toThrow(DomainError);
    });
});
