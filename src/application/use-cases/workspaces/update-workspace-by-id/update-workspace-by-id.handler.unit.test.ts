import { describe, expect, test } from 'vitest';

import { createUpdateWorkspaceByIdFixture } from '../../../../../test/helpers/fixtures/workspaces/handlers.helper.ts';
import { DomainError, EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import {
    WorkspaceNameAlreadyExistsError,
    WorkspaceSlugAlreadyExistsError,
} from '../../../../domain/errors/workspace.errors.ts';
import { failure } from '../../../../domain/shared/result.shared.ts';
import {
    APPLICATION_NOT_FOUND,
    WORKSPACE_NOT_FOUND,
} from '../../../responses/workspaces.responses.ts';
import {
    WORKSPACE_NAME_ALREADY_EXISTS,
    WORKSPACE_SLUG_ALREADY_EXISTS,
} from '../create-workspace/create-workspace.result.ts';

describe('UpdateWorkspaceByIdHandler', () => {
    test('replaces details in the authenticated scope and returns the persisted DTO', async () => {
        // ARRANGE
        const { workspace, workspacesRepository, handler, command } =
            createUpdateWorkspaceByIdFixture();
        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual({
            ok: true,
            value: {
                id: workspace.id.value,
                title: command.title,
                description: command.description,
                name: command.name,
                slug: command.slug,
                createdAt: workspace.createdAt.toISOString(),
                updatedAt: '2026-11-10T10:00:00.000Z',
            },
        });

        expect(workspacesRepository.update).toHaveBeenCalledOnce();
        expect(workspacesRepository.update.mock.calls[0]![0]).toEqual(workspace.applicationId);
        expect(workspacesRepository.update.mock.calls[0]![1]).toBe(workspace);
        expect(workspace.title.value).toBe(command.title);
    });

    test('returns application not found without looking up a workspace', async () => {
        // ARRANGE
        const { applicationsRepository, workspacesRepository, handler, command } =
            createUpdateWorkspaceByIdFixture();
        applicationsRepository.findById.mockResolvedValue(null);
        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(APPLICATION_NOT_FOUND));

        expect(workspacesRepository.update).not.toHaveBeenCalled();
    });

    test('returns workspace not found without writing', async () => {
        // ARRANGE
        const { workspacesRepository, handler, command } = createUpdateWorkspaceByIdFixture();
        workspacesRepository.findById.mockResolvedValue(null);
        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(WORKSPACE_NOT_FOUND));
        expect(workspacesRepository.update).not.toHaveBeenCalled();
    });

    test.each(['applicationId', 'workspaceId', 'title', 'description', 'name', 'slug'] as const)(
        'rejects invalid %s without updating',
        async (field) => {
            // ARRANGE
            const { workspacesRepository, handler, command } = createUpdateWorkspaceByIdFixture();
            // ACT
            const actual = handler.execute({ ...command, [field]: '' });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);
            expect(workspacesRepository.update).not.toHaveBeenCalled();
        }
    );

    test.each([
        [new EntityNotFoundError('Workspace', 'id'), WORKSPACE_NOT_FOUND],
        [new WorkspaceNameAlreadyExistsError(), WORKSPACE_NAME_ALREADY_EXISTS],
        [new WorkspaceSlugAlreadyExistsError(), WORKSPACE_SLUG_ALREADY_EXISTS],
    ] as const)('maps write failures to %s', async (error, reason) => {
        // ARRANGE
        const { workspacesRepository, handler, command } = createUpdateWorkspaceByIdFixture();
        workspacesRepository.update.mockRejectedValue(error);
        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(reason));
    });

    test('propagates unexpected persistence errors', async () => {
        // ARRANGE
        const { workspacesRepository, handler, command } = createUpdateWorkspaceByIdFixture();
        const error = new Error('database unavailable');
        workspacesRepository.update.mockRejectedValue(error);
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
