import { FILE_STATUS } from '../../../domain/types/file/status.type.ts';
import { DEMO_APPLICATIONS } from './applications.seed-data.ts';

export const DEMO_FILE_WORKSPACE = {
    id: '7a316e46-c2fc-4f75-a224-5e11f8cf0101',
    applicationId: DEMO_APPLICATIONS[0].id,
    title: 'Demo files',
    description: 'Workspace for demo file records',
    name: 'demo-files',
    slug: 'demo-files',
} as const;

/** This failed record does not claim that an object is present in storage. */
export const DEMO_FILES = [
    {
        id: '9b376e46-c2fc-4f75-a224-5e11f8cf0101',
        applicationId: DEMO_FILE_WORKSPACE.applicationId,
        workspaceId: DEMO_FILE_WORKSPACE.id,
        objectId: '9b376e46-c2fc-4f75-a224-5e11f8cf0102',
        name: 'demo-file',
        namespace: 'demo',
        mimeType: 'text/plain',
        extension: 'txt',
        checksum: '0'.repeat(64),
        metadata: { example: true },
        sizeBytes: 0n,
        status: FILE_STATUS.FAILED,
        rowVersion: 1n,
    },
] as const;
