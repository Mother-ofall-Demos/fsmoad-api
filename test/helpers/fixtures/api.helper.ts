import type { FastifyInstance } from 'fastify';

import { createApplication } from '../factories/application.helper.ts';
import { createApplicationToken } from '../factories/application-token.helper.ts';
import { createFile } from '../factories/file.helper.ts';
import {
    createUploadSession,
    createUploadSessionFileChunk,
} from '../factories/upload-session.helper.ts';
import { createWorkspace } from '../factories/workspace.helper.ts';
import { createApplicationTokenHeaders, setApplicationAccounting } from '../http/api.helper.ts';

export function insertApiApplication(
    app: FastifyInstance,
    overrides: Parameters<typeof createApplication>[0] = {}
) {
    return app.diContainer.cradle.applicationsRepository.insert(createApplication(overrides));
}

export async function createApiToken(app: FastifyInstance) {
    const application = await insertApiApplication(app);
    const token = await app.diContainer.cradle.applicationTokensRepository.insert(
        application.id,
        createApplicationToken({
            applicationId: application.id.value,
            application,
            expiresAt: null,
        })
    );
    return { application, token };
}

export async function createApiApplication(
    app: FastifyInstance,
    overrides: Parameters<typeof createApplication>[0] = {}
) {
    const application = await insertApiApplication(app, overrides);
    const headers = await createApplicationTokenHeaders(app, application.id);
    return { application, headers };
}

export async function createApiWorkspace(app: FastifyInstance) {
    const fixture = await createApiApplication(app);
    const workspace = await app.diContainer.cradle.workspacesRepository.insert(
        fixture.application.id,
        createWorkspace({ applicationId: fixture.application.id.value })
    );
    return { ...fixture, workspace };
}

export async function createApiFile(
    app: FastifyInstance,
    overrides: Parameters<typeof createFile>[0] = {},
    content?: Buffer
) {
    const fixture = await createApiWorkspace(app);
    const { application, workspace } = fixture;
    const file = createFile({
        applicationId: application.id.value,
        workspaceId: workspace.id.value,
        workspace,
        sizeBytes: BigInt(content?.length ?? 3),
        rowVersion: 1n,
        ...overrides,
    });
    await app.diContainer.cradle.filesRepository.insert(
        { applicationId: application.id, workspaceId: workspace.id },
        file
    );
    if (content !== undefined) {
        const { storageGeneratorService, storageHandlerService } = app.diContainer.cradle;
        await storageHandlerService.write(
            content,
            storageGeneratorService.generateFinalSystemObjectId(file.objectId.value, file.id.value),
            'objects'
        );
    }
    return { ...fixture, file };
}

async function insertUpload(
    app: FastifyInstance,
    fixture: Awaited<ReturnType<typeof createApiWorkspace>>,
    overrides: Parameters<typeof createUploadSession>[0] = {}
) {
    const { application, workspace } = fixture;
    const session = createUploadSession({
        applicationId: application.id.value,
        workspaceId: workspace.id.value,
        workspace,
        totalSizeBytes: '3',
        expiresAt: new Date(Date.now() + 86_400_000),
        ...overrides,
    });
    await app.diContainer.cradle.uploadSessionsRepository.insert(
        { applicationId: application.id },
        session
    );
    return { ...fixture, session };
}

export async function createApiUpload(app: FastifyInstance) {
    return insertUpload(app, await createApiWorkspace(app));
}

async function insertPart(
    app: FastifyInstance,
    session: ReturnType<typeof createUploadSession>,
    completed: boolean
) {
    const part = createUploadSessionFileChunk({
        uploadId: session.id.value,
        initialByte: '0',
        lastByte: session.totalSizeBytes.value.toString(),
        status: completed ? 'completed' : 'created',
        totalCommittedOffset: completed ? session.totalSizeBytes.value.toString() : '0',
        completedAt: completed ? new Date('2026-11-10T10:02:00Z') : null,
    });
    await app.diContainer.cradle.uploadSessionFileChunksRepository.insertMany([part]);
    session.assignFileChunks([part]);
    return part;
}

/** Seed a single part without calling an upload endpoint. */
export async function createApiUploadPart(
    app: FastifyInstance,
    { content, completed = false }: { content?: Buffer; completed?: boolean } = {}
) {
    const fixture = await insertUpload(app, await createApiWorkspace(app), {
        totalSizeBytes: String(content?.length ?? 3),
        status: completed ? 'uploading' : 'created',
    });
    const { application, session } = fixture;
    const part = await insertPart(app, session, completed);
    await setApplicationAccounting(app, application.id, {
        usedBytes: 0n,
        reservedBytes: session.totalSizeBytes.value,
    });
    if (content !== undefined) {
        await app.diContainer.cradle.storageHandlerService.write(
            content,
            part.objectId.value,
            'staging'
        );
    }
    return { ...fixture, session, part };
}

export async function createApiPublishedUpload(app: FastifyInstance, content: Buffer) {
    const fixture = await createApiFile(app, {}, content);
    const { file } = fixture;
    const upload = await insertUpload(app, fixture, {
        totalSizeBytes: String(content.length),
        mimeType: file.mimeType.value,
        extension: file.extension.value,
        status: 'completed',
        completedAt: new Date(),
        filePublicationMetadata: {
            fileId: file.id.value,
            objectId: file.objectId.value,
            checksum: file.checksum.value,
        },
    });
    const part = await insertPart(app, upload.session, true);
    return { ...upload, part };
}
