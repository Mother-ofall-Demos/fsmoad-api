import { describe, expect, test } from 'vitest';

import {
    ApplicationTokenAlreadyExistsError,
    ApplicationTokenKeyPrefixAlreadyExistsError,
} from './application-token.errors.ts';
import { DomainError } from './domain.error.ts';

describe('application token errors', () => {
    test.each([
        [ApplicationTokenAlreadyExistsError, 'An application token with this ID already exists'],
        [
            ApplicationTokenKeyPrefixAlreadyExistsError,
            'An application token with this key prefix already exists',
        ],
    ] as const)('exposes the concrete %s error without credential values', (ErrorType, message) => {
        // ARRANGE
        // ACT
        const error = new ErrorType();
        // ASSERT
        expect(error).toBeInstanceOf(DomainError);
        expect(error).toMatchObject({
            name: ErrorType.name,
            message,
        });
    });
});
