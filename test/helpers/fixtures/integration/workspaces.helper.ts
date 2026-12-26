import type { TestContext } from 'vitest';

import type { ApplicationRecord } from '../../../../src/domain/schemas/application/application.schema.ts';
import type { WorkspaceRecord } from '../../../../src/domain/schemas/workspace/workspace.schema.ts';
import { createIntegrationApp } from '../../database/integration-app.helper.ts';
import { createApplication } from '../../factories/application.helper.ts';
import { createWorkspace } from '../../factories/workspace.helper.ts';

export async function createWorkspaceIntegrationFixture(
    context: TestContext,
    applicationOverrides: Partial<ApplicationRecord> = {},
    workspaceOverrides: Partial<WorkspaceRecord> = {}
) {
    const integration = await createIntegrationApp(context);
    const { applicationsRepository, workspacesRepository } = integration.app.diContainer.cradle;
    const application = await applicationsRepository.insert(
        createApplication(applicationOverrides)
    );
    const workspace = await workspacesRepository.insert(
        application.id,
        createWorkspace({ applicationId: application.id.value, ...workspaceOverrides })
    );
    return { ...integration, application, workspace };
}
