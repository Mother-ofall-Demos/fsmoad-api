import { describe, expect, test } from 'vitest';

import { DomainError } from './domain.error.ts';
import {
    WorkspaceAlreadyExistsError,
    WorkspaceNameAlreadyExistsError,
    WorkspaceSlugAlreadyExistsError,
} from './workspace.errors.ts';

describe('workspace conflicts', () => {
    test.each([
        [WorkspaceAlreadyExistsError, 'Workspace already exists'],
        [WorkspaceNameAlreadyExistsError, 'A workspace with this name already exists'],
        [WorkspaceSlugAlreadyExistsError, 'A workspace with this slug already exists'],
    ] as const)('reports %s with a stable domain message', (ErrorType, message) => {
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
