import { describe, expect, test } from 'vitest';

import { createGetWorkspaceByIdFixture } from '../../../../../test/helpers/fixtures/workspaces/handlers.helper.ts';
import { DomainError } from '../../../../domain/errors/domain.error.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { toWorkspaceDTO } from '../../../dtos/workspace/workspace.dto.ts';
import {
    APPLICATION_NOT_FOUND,
    WORKSPACE_NOT_FOUND,
} from '../../../responses/workspaces.responses.ts';

describe('GetWorkspaceByIdHandler', () => {
    test('looks up the workspace within the normalized application scope and returns its DTO', async () => {
        // ARRANGE
        const { workspace, workspacesRepository, handler } = createGetWorkspaceByIdFixture();
        workspacesRepository.findById.mockResolvedValue(workspace);

        // ACT
        const actual = await handler.execute({
            applicationId: workspace.applicationId.value.toUpperCase(),
            workspaceId: workspace.id.value.toUpperCase(),
        });

        // ASSERT
        expect(actual).toEqual(success(toWorkspaceDTO(workspace)));
    });

    test('returns application not found without querying workspaces', async () => {
        // ARRANGE
        const { workspace, applicationsRepository, handler } = createGetWorkspaceByIdFixture();
        applicationsRepository.findById.mockResolvedValue(null);
        // ACT
        const actual = await handler.execute({
            applicationId: workspace.applicationId.value,
            workspaceId: workspace.id.value,
        });

        // ASSERT
        expect(actual).toEqual(failure(APPLICATION_NOT_FOUND));
    });

    test('returns not found when the scoped lookup has no result', async () => {
        // ARRANGE
        const { workspace, workspacesRepository, handler } = createGetWorkspaceByIdFixture();
        workspacesRepository.findById.mockResolvedValue(null);
        // ACT
        const actual = await handler.execute({
            applicationId: workspace.applicationId.value,
            workspaceId: workspace.id.value,
        });

        // ASSERT
        expect(actual).toEqual(failure(WORKSPACE_NOT_FOUND));
    });

    test.each(['applicationId', 'workspaceId'] as const)(
        'rejects an invalid %s before querying',
        async (field) => {
            // ARRANGE
            const { workspace, handler } = createGetWorkspaceByIdFixture();
            // ACT
            const actual = handler.execute({
                applicationId: workspace.applicationId.value,
                workspaceId: workspace.id.value,
                [field]: 'invalid',
            });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);
        }
    );

    test.each(['application', 'workspace'] as const)(
        'propagates %s persistence errors',
        async (source) => {
            // ARRANGE
            const { workspace, applicationsRepository, workspacesRepository, handler } =
                createGetWorkspaceByIdFixture();
            const error = new Error('database unavailable');
            if (source === 'application') applicationsRepository.findById.mockRejectedValue(error);
            else workspacesRepository.findById.mockRejectedValue(error);
            // ACT
            const actual = handler.execute({
                applicationId: workspace.applicationId.value,
                workspaceId: workspace.id.value,
            });

            // ASSERT
            await expect(actual).rejects.toBe(error);
            if (source === 'application')
                expect(workspacesRepository.findById).not.toHaveBeenCalled();
        }
    );
});
