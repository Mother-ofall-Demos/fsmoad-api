import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { Status } from './status.vo.ts';

describe('Application Status', () => {
    test.each(['active', 'suspended', 'deleted'])('accepts the %s status', (value) => {
        // ARRANGE
        // ACT
        const actual = Status.isValid(value);

        // ASSERT
        expect(actual).toBe(true);
        expect(Status.from(value).value).toBe(value);
        expect(Status.from(value).equals(Status.from(value))).toBe(true);
    });

    test.each(['', 'unknown', 'ACTIVE'])('rejects an unsupported status (%j)', (value) => {
        // ARRANGE
        // ACT
        const actual = Status.isValid(value);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => Status.from(value)).toThrow(DomainError);
    });
});
