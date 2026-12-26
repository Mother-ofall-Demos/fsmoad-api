import { describe, expect, test } from 'vitest';

import {
    createWorkspaceHandlerFixture,
    instant,
    workspaceId,
} from '../../../../../test/helpers/fixtures/workspaces/handlers.helper.ts';
import { DomainError } from '../../../../domain/errors/domain.error.ts';
import {
    WorkspaceNameAlreadyExistsError,
    WorkspaceSlugAlreadyExistsError,
} from '../../../../domain/errors/workspace.errors.ts';
import { failure } from '../../../../domain/shared/result.shared.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/workspaces.responses.ts';
import {
    WORKSPACE_GENERATED_VALUE_INVALID,
    WORKSPACE_NAME_ALREADY_EXISTS,
    WORKSPACE_SLUG_ALREADY_EXISTS,
} from './create-workspace.result.ts';

describe('CreateWorkspaceHandler', () => {
    test('creates and returns the persisted workspace using submitted values', async () => {
        // ARRANGE
        const { handler, command, workspacesRepository } = createWorkspaceHandlerFixture();
        // ACT
        const result = await handler.execute(command);
        // ASSERT
        expect(result).toEqual({
            ok: true,
            value: {
                id: workspaceId,
                title: 'My Title',
                description: 'Description',
                name: 'given-name',
                slug: 'given-slug',
                createdAt: instant.toISOString(),
                updatedAt: instant.toISOString(),
            },
        });

        expect(workspacesRepository.insert).toHaveBeenCalledOnce();
    });

    test('generates missing name and slug from the title', async () => {
        // ARRANGE
        const { handler, command } = createWorkspaceHandlerFixture();
        command.workspaceData.name = null;
        command.workspaceData.slug = null;
        // ACT
        const result = await handler.execute(command);
        // ASSERT
        expect(result).toMatchObject({ ok: true, value: { name: 'my-title', slug: 'my-title' } });
    });

    test.each(['name', 'slug'] as const)(
        'returns a validation failure when a generated %s is empty',
        async (field) => {
            // ARRANGE
            const { handler, command, workspacesRepository } = createWorkspaceHandlerFixture();
            command.workspaceData[field] = null;
            command.workspaceData.title = '🎉';

            // ACT
            const actual = await handler.execute(command);

            // ASSERT
            expect(actual).toEqual(failure(WORKSPACE_GENERATED_VALUE_INVALID));
            expect(workspacesRepository.insert).not.toHaveBeenCalled();
        }
    );

    test('returns application not found before generating or inserting anything', async () => {
        // ARRANGE
        const { handler, command, applicationsRepository, workspacesRepository } =
            createWorkspaceHandlerFixture();
        applicationsRepository.findById.mockResolvedValue(null);
        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(APPLICATION_NOT_FOUND));
        expect(workspacesRepository.insert).not.toHaveBeenCalled();
    });

    test.each([
        ['name', WorkspaceNameAlreadyExistsError, WORKSPACE_NAME_ALREADY_EXISTS],
        ['slug', WorkspaceSlugAlreadyExistsError, WORKSPACE_SLUG_ALREADY_EXISTS],
    ] as const)(
        'returns a failure for a conflicting %s when its auto-generate setting is false',
        async (field, ErrorType, reason) => {
            // ARRANGE
            const { handler, command, workspacesRepository } = createWorkspaceHandlerFixture();
            command.settings = { autoGenerateName: true, autoGenerateSlug: true };
            if (field === 'name') command.settings.autoGenerateName = false;
            else command.settings.autoGenerateSlug = false;
            workspacesRepository.insert.mockRejectedValueOnce(new ErrorType());
            // ACT
            const actual = await handler.execute(command);

            // ASSERT
            expect(actual).toEqual(failure(reason));
            expect(workspacesRepository.insert).toHaveBeenCalledOnce();
        }
    );

    test.each([
        ['name', WorkspaceNameAlreadyExistsError, 'given-name-0042', 'given-slug'],
        ['slug', WorkspaceSlugAlreadyExistsError, 'given-name', 'given-slug-0042'],
    ] as const)(
        'retries a conflicting %s with a suffix when its setting is true',
        async (field, ErrorType, name, slug) => {
            // ARRANGE
            const { handler, command, workspacesRepository } = createWorkspaceHandlerFixture();
            if (field === 'name') command.settings.autoGenerateName = true;
            else command.settings.autoGenerateSlug = true;
            workspacesRepository.insert.mockRejectedValueOnce(new ErrorType());
            // ACT
            const result = await handler.execute(command);
            // ASSERT
            expect(result).toMatchObject({ ok: true, value: { name, slug } });
            expect(workspacesRepository.insert).toHaveBeenCalledTimes(2);

            const first = workspacesRepository.insert.mock.calls[0]![1];
            const second = workspacesRepository.insert.mock.calls[1]![1];
            expect(second).toMatchObject({
                id: first.id,
                createdAt: first.createdAt,
            });
        }
    );

    test('retries collisions of generated values and preserves the original bases', async () => {
        // ARRANGE
        const { handler, command, workspacesRepository, digitsGenerator } =
            createWorkspaceHandlerFixture();
        command.workspaceData.name = null;
        command.workspaceData.slug = null;
        command.settings = { autoGenerateName: true, autoGenerateSlug: true };
        digitsGenerator.generate
            .mockReturnValueOnce('0001')
            .mockReturnValueOnce('0002')
            .mockReturnValueOnce('0003');
        workspacesRepository.insert
            .mockRejectedValueOnce(new WorkspaceNameAlreadyExistsError())
            .mockRejectedValueOnce(new WorkspaceNameAlreadyExistsError())
            .mockRejectedValueOnce(new WorkspaceSlugAlreadyExistsError());
        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toMatchObject({
            ok: true,
            value: { name: 'my-title-0002', slug: 'my-title-0003' },
        });
        expect(digitsGenerator.generate.mock.calls).toEqual([[4], [4], [4]]);
        expect(workspacesRepository.insert).toHaveBeenCalledTimes(4);
    });

    test.each([
        ['name', WorkspaceNameAlreadyExistsError, WORKSPACE_NAME_ALREADY_EXISTS],
        ['slug', WorkspaceSlugAlreadyExistsError, WORKSPACE_SLUG_ALREADY_EXISTS],
    ] as const)(
        'applies the %s conflict setting to values generated from the title',
        async (field, ErrorType, reason) => {
            // ARRANGE
            const { handler, command, workspacesRepository } = createWorkspaceHandlerFixture();
            command.workspaceData.name = null;
            command.workspaceData.slug = null;
            command.settings = { autoGenerateName: true, autoGenerateSlug: true };
            if (field === 'name') command.settings.autoGenerateName = false;
            else command.settings.autoGenerateSlug = false;
            workspacesRepository.insert.mockRejectedValueOnce(new ErrorType());

            // ACT
            const actual = await handler.execute(command);

            // ASSERT
            expect(actual).toEqual(failure(reason));
            expect(workspacesRepository.insert.mock.calls[0]![1][field].value).toBe('my-title');
        }
    );

    test.each([
        [WorkspaceNameAlreadyExistsError, WORKSPACE_NAME_ALREADY_EXISTS],
        [WorkspaceSlugAlreadyExistsError, WORKSPACE_SLUG_ALREADY_EXISTS],
    ] as const)('stops after repeated suffix collisions', async (ErrorType, reason) => {
        // ARRANGE
        const { handler, command, workspacesRepository } = createWorkspaceHandlerFixture();
        command.settings = { autoGenerateName: true, autoGenerateSlug: true };
        workspacesRepository.insert.mockRejectedValue(new ErrorType());
        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(reason));
        expect(workspacesRepository.insert).toHaveBeenCalledTimes(101);
    });

    test('rejects invalid input and propagates unexpected errors', async () => {
        // ARRANGE
        const { handler, command, applicationsRepository, workspacesRepository } =
            createWorkspaceHandlerFixture();
        command.workspaceData.name = 'Invalid Name';
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(DomainError);
        expect(workspacesRepository.insert).not.toHaveBeenCalled();
        command.workspaceData.name = 'valid-name';
        const error = new Error('database unavailable');
        workspacesRepository.insert.mockRejectedValue(error);
        await expect(handler.execute(command)).rejects.toBe(error);
        applicationsRepository.findById.mockRejectedValue(error);
        await expect(handler.execute(command)).rejects.toBe(error);
    });
});
