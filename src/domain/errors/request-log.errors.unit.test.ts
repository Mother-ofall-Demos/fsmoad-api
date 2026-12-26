import { describe, expect, test } from 'vitest';

import { DomainError } from './domain.error.ts';
import { RequestLogAlreadyExistsError } from './request-log.errors.ts';

describe('request log errors', () => {
    test('identifies an existing request log as a domain conflict', () => {
        // ARRANGE
        // ACT
        const error = new RequestLogAlreadyExistsError();

        // ASSERT
        expect(error).toBeInstanceOf(DomainError);
        expect(error).toMatchObject({
            name: 'RequestLogAlreadyExistsError',
            message: 'A request log with this ID already exists',
        });
    });
});
