import type { TestContext } from 'vitest';

import { createIntegrationApp } from '../../database/integration-app.helper.ts';
import { createApplication } from '../../factories/application.helper.ts';
import { createFile } from '../../factories/file.helper.ts';
import { createResponseLogRecord } from '../../factories/response-log.helper.ts';
import { createWorkspaceIntegrationFixture } from './workspaces.helper.ts';

export async function createRequestLogsRepositoryIntegrationFixture(context: TestContext) {
    const integration = await createIntegrationApp(context);
    const application =
        await integration.app.diContainer.cradle.applicationsRepository.insert(createApplication());
    return { ...integration, applicationId: application.id };
}

export async function createResponseLogsRepositoryIntegrationFixture(context: TestContext) {
    const record = createResponseLogRecord();
    const integration = await createWorkspaceIntegrationFixture(
        context,
        { id: record.applicationId! },
        { id: record.workspaceId! }
    );
    const { application, workspace, app } = integration;
    await app.diContainer.cradle.filesRepository.insert(
        { applicationId: application.id, workspaceId: workspace.id },
        createFile({
            id: record.fileId!,
            applicationId: application.id.value,
            workspaceId: workspace.id.value,
        })
    );
    return { ...integration, applicationId: application.id, record };
}
