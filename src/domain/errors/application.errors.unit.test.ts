import { describe, expect, test } from 'vitest';

import { ApplicationAlreadyExistsError } from './application.errors.ts';
import { DomainError } from './domain.error.ts';

describe('ApplicationAlreadyExistsError', () => {
    test('exposes the duplicate identity domain error', () => {
        // ARRANGE
        // ACT
        const error = new ApplicationAlreadyExistsError();
        // ASSERT
        expect(error).toBeInstanceOf(DomainError);
        expect(error).toMatchObject({
            name: 'ApplicationAlreadyExistsError',
            message: 'An application with this ID already exists',
        });
    });
});
