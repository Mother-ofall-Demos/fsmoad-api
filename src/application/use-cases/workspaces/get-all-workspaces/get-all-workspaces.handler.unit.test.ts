import { describe, expect, test } from 'vitest';

import { createWorkspace } from '../../../../../test/helpers/factories/workspace.helper.ts';
import { createMockWorkspacesRepository } from '../../../../../test/helpers/repositories/workspaces.helper.ts';
import { DomainError } from '../../../../domain/errors/domain.error.ts';
import { Id } from '../../../../domain/value-objects/application/id.vo.ts';
import { toWorkspaceDTO } from '../../../dtos/workspace/workspace.dto.ts';
import { GetAllWorkspacesHandler } from './get-all-workspaces.handler.ts';

describe('GetAllWorkspacesHandler', () => {
    test('returns DTOs for the authenticated application using its normalized ID', async () => {
        // ARRANGE
        const workspace = createWorkspace();
        const workspacesRepository = createMockWorkspacesRepository();
        workspacesRepository.listAll.mockResolvedValue([workspace]);
        const handler = new GetAllWorkspacesHandler({ workspacesRepository });

        // ACT
        const actual = await handler.execute({
            applicationId: workspace.applicationId.value.toUpperCase(),
        });

        // ASSERT
        expect(actual).toEqual([toWorkspaceDTO(workspace)]);
        expect(workspacesRepository.listAll).toHaveBeenCalledExactlyOnceWith(
            Id.from(workspace.applicationId.value)
        );
    });

    test('returns an empty array when the application has no workspaces', async () => {
        // ARRANGE
        const workspacesRepository = createMockWorkspacesRepository();
        workspacesRepository.listAll.mockResolvedValue([]);
        const handler = new GetAllWorkspacesHandler({ workspacesRepository });
        // ACT
        const actual = await handler.execute({
            applicationId: createWorkspace().applicationId.value,
        });

        // ASSERT
        expect(actual).toEqual([]);
    });

    test('rejects invalid application IDs before querying', async () => {
        // ARRANGE
        const workspacesRepository = createMockWorkspacesRepository();
        const handler = new GetAllWorkspacesHandler({ workspacesRepository });
        // ACT
        const actual = handler.execute({ applicationId: 'invalid' });

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(DomainError);
        expect(workspacesRepository.listAll).not.toHaveBeenCalled();
    });

    test('propagates repository failures', async () => {
        // ARRANGE
        const error = new Error('database unavailable');
        const workspacesRepository = createMockWorkspacesRepository();
        workspacesRepository.listAll.mockRejectedValue(error);
        const handler = new GetAllWorkspacesHandler({ workspacesRepository });
        // ACT
        const actual = handler.execute({ applicationId: createWorkspace().applicationId.value });

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
