import type { TestContext } from 'vitest';

import { createUploadSession } from '../../factories/upload-session.helper.ts';
import { createWorkspaceIntegrationFixture } from './workspaces.helper.ts';

export async function createUploadSessionsRepositoryIntegrationFixture(
    context: TestContext,
    overrides: Parameters<typeof createUploadSession>[0] = {}
) {
    const integration = await createWorkspaceIntegrationFixture(context);
    const { application, workspace, app } = integration;
    const session = createUploadSession({
        applicationId: application.id.value,
        workspaceId: workspace.id.value,
        workspace,
        ...overrides,
    });
    const storedSession = await app.diContainer.cradle.uploadSessionsRepository.insert(
        { applicationId: application.id },
        session
    );
    return { ...integration, session, storedSession };
}
