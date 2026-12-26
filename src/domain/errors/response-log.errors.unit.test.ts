import { describe, expect, test } from 'vitest';

import { DomainError } from './domain.error.ts';
import { ResponseLogAlreadyExistsError } from './response-log.errors.ts';

describe('response log errors', () => {
    test('identifies an existing response log as a domain conflict', () => {
        // ARRANGE
        // ACT
        const error = new ResponseLogAlreadyExistsError();

        // ASSERT
        expect(error).toBeInstanceOf(DomainError);
        expect(error).toMatchObject({
            name: 'ResponseLogAlreadyExistsError',
            message: 'A response log with this ID already exists',
        });
    });
});
