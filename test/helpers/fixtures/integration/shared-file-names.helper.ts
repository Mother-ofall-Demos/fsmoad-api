import type { Cradle } from '@fastify/awilix';
import type { TestContext } from 'vitest';

import type { Workspace } from '../../../../src/domain/entities/workspace/workspace.entity.ts';
import { createFile } from '../../factories/file.helper.ts';
import { createWorkspaceIntegrationFixture } from './workspaces.helper.ts';

export function createSharedFileNamesIntegrationFixture(context: TestContext) {
    return createWorkspaceIntegrationFixture(context, { quotaBytes: 4096n });
}

export async function createSharedNameEntry(
    kind: 'file' | 'session',
    dependencies: Cradle,
    workspace: Workspace
) {
    const properties = {
        applicationId: workspace.applicationId.value,
        workspaceId: workspace.id.value,
        name: 'shared-name',
        namespace: 'documents',
        mimeType: 'text/plain',
        autoConfigName: false,
    };
    return kind === 'session'
        ? dependencies.createUploadSessionHandler.execute({
              ...properties,
              totalSizeBytes: 8n,
              metadata: {},
          })
        : dependencies.uploadSimpleFileHandler.execute({
              ...properties,
              contentType: 'application/octet-stream',
              buffer: Buffer.from('file'),
          });
}

export async function saveSharedNameFile(
    operation: 'create' | 'rename',
    dependencies: Cradle,
    workspace: Workspace,
    autoConfigName = false
) {
    const properties = {
        applicationId: workspace.applicationId.value,
        workspaceId: workspace.id.value,
        name: 'shared-name',
        namespace: 'documents',
        autoConfigName,
    };
    if (operation === 'create') {
        return dependencies.uploadSimpleFileHandler.execute({
            ...properties,
            contentType: 'application/octet-stream',
            mimeType: 'text/plain',
            buffer: Buffer.from('file'),
        });
    }
    const file = await dependencies.filesRepository.insert(
        { applicationId: workspace.applicationId, workspaceId: workspace.id },
        createFile({
            ...properties,
            name: 'original-name',
            namespace: 'original',
            sizeBytes: 4n,
        })
    );
    return dependencies.updateFileByIdHandler.execute({
        ...properties,
        fileId: file.id.value,
    });
}
