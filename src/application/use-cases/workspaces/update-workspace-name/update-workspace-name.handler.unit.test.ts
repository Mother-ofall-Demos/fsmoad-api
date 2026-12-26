import { describe, expect, test } from 'vitest';

import { createUpdateWorkspaceNameFixture } from '../../../../../test/helpers/fixtures/workspaces/handlers.helper.ts';
import { DomainError, EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { WorkspaceNameAlreadyExistsError } from '../../../../domain/errors/workspace.errors.ts';
import { failure } from '../../../../domain/shared/result.shared.ts';
import {
    APPLICATION_NOT_FOUND,
    WORKSPACE_NOT_FOUND,
} from '../../../responses/workspaces.responses.ts';
import { WORKSPACE_NAME_ALREADY_EXISTS } from '../create-workspace/create-workspace.result.ts';

describe('UpdateWorkspaceNameHandler', () => {
    test('updates the scoped workspace name while preserving its other details', async () => {
        // ARRANGE
        const { workspace, workspacesRepository, handler, command } =
            createUpdateWorkspaceNameFixture();
        const original = {
            title: workspace.title,
            description: workspace.description,
            slug: workspace.slug,
            createdAt: workspace.createdAt,
        };
        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual({
            ok: true,
            value: {
                id: workspace.id.value,
                title: original.title.value,
                description: original.description.value,
                name: 'updated-name',
                slug: original.slug.value,
                createdAt: original.createdAt.toISOString(),
                updatedAt: '2026-11-10T10:00:00.000Z',
            },
        });

        expect(workspacesRepository.update).toHaveBeenCalledExactlyOnceWith(
            workspace.applicationId,
            workspace
        );
        expect(workspace.slug).toBe(original.slug);
    });

    test('accepts an unchanged name without generating a suffix', async () => {
        // ARRANGE
        const { workspace, handler, command } = createUpdateWorkspaceNameFixture();
        // ACT
        const actual = await handler.execute({
            ...command,
            name: workspace.name.value,
            autoConfigure: true,
        });

        // ASSERT
        expect(actual).toMatchObject({ ok: true, value: { name: workspace.name.value } });
    });

    test('returns application not found without looking up or writing the workspace', async () => {
        // ARRANGE
        const { applicationsRepository, workspacesRepository, handler, command } =
            createUpdateWorkspaceNameFixture();
        applicationsRepository.findById.mockResolvedValue(null);
        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(APPLICATION_NOT_FOUND));

        expect(workspacesRepository.update).not.toHaveBeenCalled();
    });

    test('returns workspace not found without writing', async () => {
        // ARRANGE
        const { workspacesRepository, handler, command } = createUpdateWorkspaceNameFixture();
        workspacesRepository.findById.mockResolvedValue(null);
        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(WORKSPACE_NOT_FOUND));
        expect(workspacesRepository.update).not.toHaveBeenCalled();
    });

    test.each(['applicationId', 'workspaceId', 'name'] as const)(
        'rejects invalid %s before writing',
        async (field) => {
            // ARRANGE
            const { workspacesRepository, handler, command } = createUpdateWorkspaceNameFixture();
            // ACT
            const actual = handler.execute({ ...command, [field]: '' });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);
            expect(workspacesRepository.update).not.toHaveBeenCalled();
        }
    );

    test('returns a conflict when autoConfigure is false', async () => {
        // ARRANGE
        const { workspacesRepository, handler, command } = createUpdateWorkspaceNameFixture();
        workspacesRepository.update.mockRejectedValueOnce(new WorkspaceNameAlreadyExistsError());
        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(WORKSPACE_NAME_ALREADY_EXISTS));
        expect(workspacesRepository.update).toHaveBeenCalledOnce();
    });

    test('retries collisions using four random digits and the original name', async () => {
        // ARRANGE
        const { workspacesRepository, digitsGenerator, handler, command, workspace } =
            createUpdateWorkspaceNameFixture();
        digitsGenerator.generate.mockReturnValueOnce('0001').mockReturnValueOnce('0002');
        const attemptedNames: string[] = [];
        workspacesRepository.update.mockImplementation(async (_id, item) => {
            attemptedNames.push(item.name.value);
            if (attemptedNames.length < 3) throw new WorkspaceNameAlreadyExistsError();
            return item;
        });
        // ACT
        const actual = await handler.execute({ ...command, autoConfigure: true });

        // ASSERT
        expect(actual).toMatchObject({
            ok: true,
            value: { name: 'updated-name-0002', slug: workspace.slug.value },
        });
        expect(attemptedNames).toEqual(['updated-name', 'updated-name-0001', 'updated-name-0002']);
        expect(digitsGenerator.generate.mock.calls).toEqual([[4], [4]]);
    });

    test('returns a conflict after 100 failed suffix attempts', async () => {
        // ARRANGE
        const { workspacesRepository, handler, command } = createUpdateWorkspaceNameFixture();
        workspacesRepository.update.mockRejectedValue(new WorkspaceNameAlreadyExistsError());
        // ACT
        const actual = await handler.execute({ ...command, autoConfigure: true });

        // ASSERT
        expect(actual).toEqual(failure(WORKSPACE_NAME_ALREADY_EXISTS));
        expect(workspacesRepository.update).toHaveBeenCalledTimes(101);
    });

    test('returns not found if the workspace disappears before the update', async () => {
        // ARRANGE
        const { workspacesRepository, handler, command } = createUpdateWorkspaceNameFixture();
        workspacesRepository.update.mockRejectedValueOnce(
            new EntityNotFoundError('Workspace', command.workspaceId)
        );
        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(WORKSPACE_NOT_FOUND));
    });

    test('propagates unexpected persistence errors', async () => {
        // ARRANGE
        const { workspacesRepository, handler, command } = createUpdateWorkspaceNameFixture();
        const error = new Error('database unavailable');
        workspacesRepository.update.mockRejectedValueOnce(error);
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
