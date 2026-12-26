import { randomUUID } from 'node:crypto';

import type { TestContext } from 'vitest';

import { createFile } from '../../factories/file.helper.ts';
import { createWorkspace } from '../../factories/workspace.helper.ts';
import { createWorkspaceIntegrationFixture } from './workspaces.helper.ts';

export async function createFilesRepositoryIntegrationFixture(context: TestContext) {
    const integration = await createWorkspaceIntegrationFixture(context);
    const { application, workspace, app } = integration;
    const { workspacesRepository, filesRepository } = app.diContainer.cradle;
    const destination = await workspacesRepository.insert(
        application.id,
        createWorkspace({
            id: randomUUID(),
            applicationId: application.id.value,
            name: 'destination',
            slug: 'destination',
        })
    );
    const scope = { applicationId: application.id, workspaceId: workspace.id };
    const destinationScope = { applicationId: application.id, workspaceId: destination.id };
    const file = await filesRepository.insert(
        scope,
        createFile({
            applicationId: application.id.value,
            workspaceId: workspace.id.value,
        })
    );
    return { ...integration, destination, scope, destinationScope, file };
}
