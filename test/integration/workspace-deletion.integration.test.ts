import { describe, expect, test, vi } from 'vitest';

import { removePendingObject } from '../../src/application/services/storage/remove-pending-object.ts';
import { StorageEngineObjectNotFoundError } from '../../src/domain/errors/storage-engine.errors.ts';
import { success } from '../../src/domain/shared/result.shared.ts';
import { createIntegrationApp } from '../helpers/database/integration-app.helper.ts';
import { createUploadSession } from '../helpers/factories/upload-session.helper.ts';
import { createWorkspace } from '../helpers/factories/workspace.helper.ts';
import { createApiFile } from '../helpers/fixtures/api.helper.ts';
import {
    expectApiBody,
    expectApiErrorBody,
    setApplicationAccounting,
} from '../helpers/http/api.helper.ts';

describe('Workspace deletion with upload sessions', () => {
    test.for([
        'created',
        'uploading',
        'committing',
        'completed',
        'aborted',
        'expired',
        'failed',
    ] as const)(
        'blocks both deletion modes for session status %s and preserves unrelated file contents',
        async (status, context) => {
            // ARRANGE
            const { app } = await createIntegrationApp(context);
            const content = Buffer.from('abc');
            const { application, workspace, file, headers } = await createApiFile(app, {}, content);
            const { uploadSessionsRepository, workspacesRepository } = app.diContainer.cradle;
            const destination = await workspacesRepository.insert(
                application.id,
                createWorkspace({
                    applicationId: application.id.value,
                    id: '8b376e46-c2fc-4f75-a224-5e11f8cf0102',
                    name: 'destination',
                    slug: 'destination',
                })
            );
            await uploadSessionsRepository.insert(
                { applicationId: application.id },
                createUploadSession({
                    applicationId: application.id.value,
                    workspaceId: workspace.id.value,
                    name: 'separate-upload',
                    status,
                    totalSizeBytes: '3',
                })
            );

            // ACT
            const url = `/v1/workspaces/${workspace.id.value}`;
            const forced = await app.inject({
                method: 'DELETE',
                url,
                headers,
                payload: { force: true },
            });
            const moved = await app.inject({
                method: 'DELETE',
                url,
                headers,
                payload: { force: false, moveFilesTo: destination.id.value },
            });
            const download = await app.inject({
                method: 'GET',
                url: `/v1/files/${file.id.value}/content`,
                headers,
            });

            // ASSERT
            for (const response of [forced, moved]) {
                expect(response.statusCode, response.body).toBe(409);
                expectApiErrorBody(response, 409, 'Conflict', 'Workspace has upload sessions');
            }
            expect(download.statusCode, download.body).toBe(200);
            expectApiBody(download, content);
        }
    );
});

describe('Forced workspace deletion', () => {
    test('rolls back the queue, metadata and usage together on a database failure', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context);
        const content = Buffer.from('abc');
        const { application, workspace, file } = await createApiFile(app, {}, content);
        await setApplicationAccounting(app, application.id, { usedBytes: 3n, reservedBytes: 0n });
        const {
            dbTransaction,
            storageHandlerService,
            storageGeneratorService,
            applicationsRepository,
        } = app.diContainer.cradle;
        const name = storageGeneratorService.generateFinalSystemObjectId(
            file.objectId.value,
            file.id.value
        );
        const error = new Error('Failure before commit');

        // ACT
        const deletion = dbTransaction.execute(async (dependencies) => {
            const result = await dependencies.deleteWorkspaceByIdHandler.execute({
                applicationId: application.id.value,
                workspaceId: workspace.id.value,
                force: true,
                moveFilesTo: null,
                autoConfigureConflictedFilenames: false,
            });
            expect(result).toEqual(success(null));
            throw error;
        });

        // ASSERT
        await expect(deletion).rejects.toBe(error);
        await expect(dbTransaction.execute(removePendingObject)).resolves.toEqual(success(false));
        await expect(storageHandlerService.read(name, 'objects')).resolves.toEqual(content);
        const restored = await applicationsRepository.findById(application.id);
        expect(restored?.usedBytes.value).toBe(3n);
        const stored = await app.diContainer.cradle.filesRepository.findByIdForApplication(
            application.id,
            file.id
        );
        expect(stored?.isAvailable()).toBe(true);
    });

    test.for(['before unlink', 'after unlink'] as const)(
        'resumes cleanup on startup after interruption %s and releases usage once',
        async (interruption, context) => {
            // ARRANGE
            // Pause the first app's timer to control the interruption between unlink and acknowledgement.
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            context.onTestFinished(() => {
                vi.useRealTimers();
            });
            const { app, createApp } = await createIntegrationApp(context);
            const { application, workspace, file, headers } = await createApiFile(
                app,
                {},
                Buffer.from('abc')
            );
            await setApplicationAccounting(app, application.id, {
                usedBytes: 9n,
                reservedBytes: 0n,
            });
            const {
                dbTransaction,
                storageHandlerService,
                storageGeneratorService,
                diskSpaceService,
                applicationsRepository,
            } = app.diContainer.cradle;
            const name = storageGeneratorService.generateFinalSystemObjectId(
                file.objectId.value,
                file.id.value
            );
            const error = new Error('Interrupted after unlink');

            // ACT
            const response = await app.inject({
                method: 'DELETE',
                url: `/v1/workspaces/${workspace.id.value}`,
                headers,
                payload: { force: true },
            });
            expect(response.statusCode, response.body).toBe(204);
            const pending = await diskSpaceService.getSpace();
            expect(pending.usedBytes).toBe(3n);
            if (interruption === 'after unlink') {
                await expect(
                    dbTransaction.execute(async (dependencies) => {
                        expect(await removePendingObject(dependencies)).toEqual(success(true));
                        throw error;
                    })
                ).rejects.toBe(error);
                await expect(storageHandlerService.read(name, 'objects')).rejects.toBeInstanceOf(
                    StorageEngineObjectNotFoundError
                );
            }
            const nextObject = () =>
                dbTransaction.execute(async ({ pendingObjectDeletions }) =>
                    success(await pendingObjectDeletions.nextForUpdate())
                );
            expect(await nextObject()).toEqual(
                success({ fileId: file.id.value, objectId: file.objectId.value })
            );
            vi.useRealTimers();
            const restarted = await createApp({
                environment: { STORAGE_PATH: app.environment.STORAGE_PATH },
            });

            // ASSERT
            await expect.poll(nextObject).toEqual(success(null));
            // A locked row is skipped, so drain the worker before checking its committed result.
            await restarted.close();
            expect(await nextObject()).toEqual(success(null));
            expect(await diskSpaceService.getSpace()).toMatchObject({ usedBytes: 0n });
            const updated = await applicationsRepository.findById(application.id);
            expect(updated?.usedBytes.value).toBe(6n);
        }
    );
});
