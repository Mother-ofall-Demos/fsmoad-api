import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { PartsOnDemand } from './parts-on-demand.vo.ts';

describe('PartsOnDemand', () => {
    test.each([true, false])('preserves the boolean value %s and compares by value', (value) => {
        // ARRANGE
        const flag = PartsOnDemand.from(value);

        // ACT
        const equal = flag.equals(PartsOnDemand.from(value));

        // ASSERT
        expect(flag.value).toBe(value);
        expect(equal).toBe(true);
        expect(flag.equals(PartsOnDemand.from(!value))).toBe(false);
    });

    test.each<unknown>([0, 1, 'true', 'false', null, undefined])(
        'rejects %o without coercion',
        (value) => {
            // ARRANGE
            const input = value as boolean;

            // ACT
            const valid = PartsOnDemand.isValid(input);

            // ASSERT
            expect(valid).toBe(false);
            expect(() => PartsOnDemand.from(input)).toThrow(DomainError);
        }
    );
});
