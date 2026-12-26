import type { ApplicationRecord } from '../../../src/domain/schemas/application/application.schema.ts';
import { createApplication } from '../factories/application.helper.ts';
import { createWorkspace } from '../factories/workspace.helper.ts';
import { createMockApplicationsRepository } from '../repositories/applications.helper.ts';
import { createMockWorkspacesRepository } from '../repositories/workspaces.helper.ts';

export function createApplicationWorkspaceData(overrides: Partial<ApplicationRecord> = {}) {
    const application = createApplication(overrides);
    const workspace = createWorkspace({ applicationId: application.id.value });
    return { application, workspace };
}

export function createApplicationWorkspaceDependencies({
    application,
    workspace,
}: ReturnType<typeof createApplicationWorkspaceData>) {
    const applicationsRepository = createMockApplicationsRepository();
    applicationsRepository.findById.mockResolvedValue(application);
    const workspacesRepository = createMockWorkspacesRepository();
    workspacesRepository.findById.mockResolvedValue(workspace);
    return { applicationsRepository, workspacesRepository };
}
