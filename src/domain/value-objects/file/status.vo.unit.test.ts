import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { FILE_STATUS } from '../../types/file/status.type.ts';
import { Status } from './status.vo.ts';

describe('File Status', () => {
    test.each(Object.values(FILE_STATUS))('accepts the defined status %s', (value) => {
        // ARRANGE
        // ACT
        const actual = Status.isValid(value);

        // ASSERT
        expect(actual).toBe(true);
        const status = Status.from(value);
        expect(status.value).toBe(value);
        expect(status.equals(Status.from(value))).toBe(true);
    });

    test.each(['', 'ready', 'PENDING', 'unknown'])('rejects invalid statuses: %j', (value) => {
        // ARRANGE
        // ACT
        const actual = Status.isValid(value);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => Status.from(value)).toThrow(DomainError);
    });
});
