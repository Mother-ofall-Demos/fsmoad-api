import { describe, expect, test } from 'vitest';

import { DomainError, EntityNotFoundError, InvalidPaginationCursorError } from './domain.error.ts';

describe('domain errors', () => {
    test('retains the concrete name, message and cause', () => {
        // ARRANGE
        const cause = new Error('database failed');
        // ACT
        const error = new DomainError('Invalid state', { cause });
        // ASSERT
        expect(error).toBeInstanceOf(Error);
        expect(error).toMatchObject({
            name: 'DomainError',
            message: 'Invalid state',
            cause,
        });
        expect(error.cause).toBe(cause);
    });

    test('identifies missing entities', () => {
        // ARRANGE
        // ACT
        const error = new EntityNotFoundError('Application', 'id-1');
        // ASSERT
        expect(error).toBeInstanceOf(DomainError);
        expect(error).toMatchObject({
            name: 'EntityNotFoundError',
            message: 'Application with id id-1 was not found',
        });
    });

    test('identifies cursors outside the requested collection', () => {
        // ARRANGE
        // ACT
        const error = new InvalidPaginationCursorError();
        // ASSERT
        expect(error).toBeInstanceOf(DomainError);
        expect(error).toMatchObject({
            name: 'InvalidPaginationCursorError',
            message: 'Cursor does not match a record in this collection',
        });
    });
});
