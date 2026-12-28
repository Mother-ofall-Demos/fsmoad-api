import { describe, expect, test } from 'vitest';

import { createUpdateWorkspaceSlugFixture } from '../../../../../test/helpers/fixtures/workspaces/handlers.helper.ts';
import { DomainError, EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { WorkspaceSlugAlreadyExistsError } from '../../../../domain/errors/workspace.errors.ts';
import { failure } from '../../../../domain/shared/result.shared.ts';
import {
    APPLICATION_NOT_FOUND,
    WORKSPACE_NOT_FOUND,
} from '../../../responses/workspaces.responses.ts';
import { WORKSPACE_SLUG_ALREADY_EXISTS } from '../create-workspace/create-workspace.result.ts';

describe('UpdateWorkspaceSlugHandler', () => {
    test('updates the scoped workspace slug while preserving its other details', async () => {
        // ARRANGE
        const { workspace, workspacesRepository, handler, command } =
            createUpdateWorkspaceSlugFixture();
        const original = {
            title: workspace.title,
            description: workspace.description,
            name: workspace.name,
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
                slug: 'updated-slug',
                name: original.name.value,
                createdAt: original.createdAt.toISOString(),
                updatedAt: '2026-11-10T10:00:00.000Z',
            },
        });

        expect(workspacesRepository.update).toHaveBeenCalledExactlyOnceWith(
            workspace.applicationId,
            workspace
        );
        expect(workspace.name).toBe(original.name);
    });

    test('accepts an unchanged slug without generating a suffix', async () => {
        // ARRANGE
        const { workspace, handler, command } = createUpdateWorkspaceSlugFixture();
        // ACT
        const actual = await handler.execute({
            ...command,
            slug: workspace.slug.value,
            autoConfigure: true,
        });

        // ASSERT
        expect(actual).toMatchObject({ ok: true, value: { slug: workspace.slug.value } });
    });

    test('returns application not found without looking up or writing the workspace', async () => {
        // ARRANGE
        const { applicationsRepository, workspacesRepository, handler, command } =
            createUpdateWorkspaceSlugFixture();
        applicationsRepository.findById.mockResolvedValue(null);
        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(APPLICATION_NOT_FOUND));

        expect(workspacesRepository.update).not.toHaveBeenCalled();
    });

    test('returns workspace not found without writing', async () => {
        // ARRANGE
        const { workspacesRepository, handler, command } = createUpdateWorkspaceSlugFixture();
        workspacesRepository.findById.mockResolvedValue(null);
        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(WORKSPACE_NOT_FOUND));
        expect(workspacesRepository.update).not.toHaveBeenCalled();
    });

    test.each(['applicationId', 'workspaceId', 'slug'] as const)(
        'rejects invalid %s before writing',
        async (field) => {
            // ARRANGE
            const { workspacesRepository, handler, command } = createUpdateWorkspaceSlugFixture();
            // ACT
            const actual = handler.execute({ ...command, [field]: '' });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);
            expect(workspacesRepository.update).not.toHaveBeenCalled();
        }
    );

    test('returns a conflict when autoConfigure is false', async () => {
        // ARRANGE
        const { workspacesRepository, handler, command } = createUpdateWorkspaceSlugFixture();
        workspacesRepository.update.mockRejectedValueOnce(new WorkspaceSlugAlreadyExistsError());
        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(WORKSPACE_SLUG_ALREADY_EXISTS));
        expect(workspacesRepository.update).toHaveBeenCalledOnce();
    });

    test('retries collisions using four random digits and the original slug', async () => {
        // ARRANGE
        const { workspacesRepository, digitsGenerator, handler, command, workspace } =
            createUpdateWorkspaceSlugFixture();
        digitsGenerator.generate.mockReturnValueOnce('0001').mockReturnValueOnce('0002');
        const attemptedSlugs: string[] = [];
        workspacesRepository.update.mockImplementation(async (_id, item) => {
            attemptedSlugs.push(item.slug.value);
            if (attemptedSlugs.length < 3) throw new WorkspaceSlugAlreadyExistsError();
            return item;
        });
        // ACT
        const actual = await handler.execute({ ...command, autoConfigure: true });

        // ASSERT
        expect(actual).toMatchObject({
            ok: true,
            value: { slug: 'updated-slug-0002', name: workspace.name.value },
        });
        expect(attemptedSlugs).toEqual(['updated-slug', 'updated-slug-0001', 'updated-slug-0002']);
        expect(digitsGenerator.generate.mock.calls).toEqual([[4], [4]]);
    });

    test('leaves room for the suffix without introducing consecutive hyphens', async () => {
        // ARRANGE
        const { workspacesRepository, digitsGenerator, handler, command } =
            createUpdateWorkspaceSlugFixture();
        const prefix = 'a'.repeat(294);
        digitsGenerator.generate.mockReturnValueOnce('0123');
        workspacesRepository.update.mockRejectedValueOnce(new WorkspaceSlugAlreadyExistsError());

        // ACT
        const actual = await handler.execute({
            ...command,
            slug: `${prefix}-abcde`,
            autoConfigure: true,
        });

        // ASSERT
        expect(actual).toMatchObject({ ok: true, value: { slug: `${prefix}-0123` } });
    });

    test('returns a conflict after 100 failed suffix attempts', async () => {
        // ARRANGE
        const { workspacesRepository, handler, command } = createUpdateWorkspaceSlugFixture();
        workspacesRepository.update.mockRejectedValue(new WorkspaceSlugAlreadyExistsError());
        // ACT
        const actual = await handler.execute({ ...command, autoConfigure: true });

        // ASSERT
        expect(actual).toEqual(failure(WORKSPACE_SLUG_ALREADY_EXISTS));
        expect(workspacesRepository.update).toHaveBeenCalledTimes(101);
    });

    test('returns not found if the workspace disappears before the update', async () => {
        // ARRANGE
        const { workspacesRepository, handler, command } = createUpdateWorkspaceSlugFixture();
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
        const { workspacesRepository, handler, command } = createUpdateWorkspaceSlugFixture();
        const error = new Error('database unavailable');
        workspacesRepository.update.mockRejectedValueOnce(error);
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
