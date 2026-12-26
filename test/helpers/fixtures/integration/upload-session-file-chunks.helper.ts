import { randomUUID } from 'node:crypto';

import type { TestContext } from 'vitest';

import { createUploadSessionFileChunk } from '../../factories/upload-session.helper.ts';
import { createUploadSessionsRepositoryIntegrationFixture } from './upload-sessions.helper.ts';

export async function createUploadChunksRepositoryIntegrationFixture(context: TestContext) {
    const fixture = await createUploadSessionsRepositoryIntegrationFixture(context, {
        totalSizeBytes: '18446744073709551627',
        workspace: null,
    });
    return { ...fixture, session: fixture.storedSession };
}

export function createIntegrationUploadPart(
    uploadId: string,
    partSign: number,
    initialByte: bigint,
    lastByte: bigint
) {
    return createUploadSessionFileChunk({
        id: randomUUID(),
        uploadId,
        partSign,
        initialByte,
        lastByte,
        objectId: `${uploadId}/upload-${String(partSign).padStart(10, '0')}.part`,
    });
}
