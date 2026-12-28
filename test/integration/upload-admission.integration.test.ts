import { describe, expect, test } from 'vitest';

import { REQUESTED_QUOTA_EXCEEDED_AVAILABLE } from '../../src/application/responses/applications.responses.ts';
import { UPLOAD_PARTS_INCOMPLETE } from '../../src/application/use-cases/uploads/complete-upload-session/complete-upload-session.result.ts';
import {
    NOT_MUCH_QUOTA_TO_BE_RESERVED,
    TOO_MANY_OUTSTANDING_UPLOADS,
} from '../../src/application/use-cases/uploads/create-upload-session/create-upload-session.result.ts';
import { failure } from '../../src/domain/shared/result.shared.ts';
import { runConcurrentWrites } from '../helpers/database/concurrent-writes.helper.ts';
import { createIntegrationApp } from '../helpers/database/integration-app.helper.ts';
import { createUploadSession } from '../helpers/factories/upload-session.helper.ts';
import { createWorkspace } from '../helpers/factories/workspace.helper.ts';
import {
    createApiUploadPart,
    createApiWorkspace,
    insertApiApplication,
} from '../helpers/fixtures/api.helper.ts';

describe('Upload admission', () => {
    test('accounts for staged bytes once and recovers after an interrupted merge', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context, {
            environment: { STORAGE_QUOTA: '8' },
        });
        const content = Buffer.from('abc');
        const { application, workspace, session, part } = await createApiUploadPart(app, {
            content,
            completed: true,
        });
        const {
            storageHandlerService,
            completeUploadSessionHandler,
            diskSpaceService,
            createUploadSessionHandler,
            storageRepository,
        } = app.diContainer.cradle;
        const command = { applicationId: application.id.value, uploadId: session.id.value };

        // ACT
        // Three staged bytes and three future merge bytes leave room for one more byte and its copy.
        const admitted = await createUploadSessionHandler.execute({
            applicationId: command.applicationId,
            workspaceId: workspace.id.value,
            name: 'second',
            namespace: 'documents',
            mimeType: 'text/plain',
            totalSizeBytes: 1n,
            autoConfigName: false,
            metadata: {},
        });
        await storageHandlerService.remove(part.objectId.value, 'staging');
        const failed = await completeUploadSessionHandler.execute(command);
        const afterFailure = await diskSpaceService.getSpace();
        await storageHandlerService.write(content, part.objectId.value, 'staging');
        // A crash before committing publication intent can leave a complete merged copy.
        await storageHandlerService.prepareUpload(command.uploadId, 1);
        const beforeRetry = await diskSpaceService.getSpace();
        const published = await completeUploadSessionHandler.execute(command);
        const repeated = await completeUploadSessionHandler.execute(command);

        // ASSERT
        expect(admitted.ok).toBe(true);
        expect(failed).toEqual(failure(UPLOAD_PARTS_INCOMPLETE));
        expect(afterFailure.usedBytes).toBe(0n);
        expect(beforeRetry.usedBytes).toBe(6n);
        expect(published).toMatchObject({ ok: true, value: { sizeBytes: '3', status: 'READY' } });
        expect(repeated).toEqual(published);
        expect(await diskSpaceService.getSpace()).toMatchObject({ usedBytes: 3n });
        expect(await storageRepository.getTotalBytes()).toMatchObject({ used: 3n, reserved: 1n });
    });

    test('creates a file above 1 GiB and resolves later pages without preallocating all parts', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context, {
            environment: { STORAGE_QUOTA: '4GB' },
        });
        const { application, workspace, headers } = await createApiWorkspace(app);
        const payload = {
            workspaceId: workspace.id.value,
            name: 'large',
            namespace: 'documents',
            mimeType: 'application/pdf',
            totalSizeBytes: '1074790401',
        };
        const { uploadSessionModel, uploadSessionFileChunkModel, applicationsRepository } =
            app.diContainer.cradle;

        // ACT
        const huge = await app.inject({
            method: 'POST',
            url: '/v1/uploads',
            headers,
            payload: { ...payload, totalSizeBytes: '9'.repeat(100_000) },
        });
        const created = await app.inject({ method: 'POST', url: '/v1/uploads', headers, payload });
        expect(created.statusCode, created.body).toBe(200);
        const first = created.json();
        const second = await app.inject({
            method: 'GET',
            url: `/v1/uploads/${first.id}?page=2`,
            headers,
        });
        const third = await app.inject({
            method: 'GET',
            url: `/v1/uploads/${first.id}?page=3`,
            headers,
        });

        // ASSERT
        expect(huge.statusCode).toBe(507);
        expect(await uploadSessionModel.count()).toBe(1);
        expect(await uploadSessionFileChunkModel.count()).toBe(100);
        expect(first.partsPagination).toMatchObject({
            page: 1,
            totalRecords: 206,
            totalPages: 3,
            hasNext: true,
        });
        expect(second.statusCode).toBe(200);
        expect(third.statusCode).toBe(200);
        expect(second.json().partsPagination).toMatchObject({ page: 2, hasNext: true });
        expect(third.json().partsPagination).toMatchObject({ page: 3, hasNext: false });
        const parts = [
            ...first.fileChunks,
            ...second.json().fileChunks,
            ...third.json().fileChunks,
        ];
        expect(parts.map((part) => part.partSign)).toEqual(
            Array.from({ length: 206 }, (_, index) => index + 1)
        );
        expect(parts.at(-1)).toMatchObject({ initialByte: '1074790400', lastByte: '1074790401' });
        const stored = await applicationsRepository.findById(application.id);
        expect(stored?.reservedBytes.value).toBe(1_074_790_401n);

        const last = parts.at(-1);
        const upload = await app.diContainer.cradle.uploadSessionPartFileChunkUploadHandler.execute(
            {
                applicationId: application.id.value,
                uploadSessionId: first.id,
                partId: last.id,
                chunkData: Buffer.from('a'),
            }
        );
        expect(upload).toMatchObject({ ok: true, value: { id: last.id, status: 'completed' } });
        const retry = await app.diContainer.cradle.uploadSessionPartFileChunkUploadHandler.execute({
            applicationId: application.id.value,
            uploadSessionId: first.id,
            partOffset: 1_074_790_400n,
            chunkData: Buffer.from('a'),
        });
        expect(retry).toEqual(upload);
        expect(await uploadSessionFileChunkModel.count()).toBe(101);
        const progress = await app.inject({
            method: 'HEAD',
            url: `/v1/uploads/${first.id}`,
            headers,
        });
        expect(progress.headers).toMatchObject({
            'upload-offset': '0',
            'upload-committed-bytes': '1',
            'upload-length': '1074790401',
        });
        const refreshed = await app.inject({
            method: 'GET',
            url: `/v1/uploads/${first.id}?page=3`,
            headers,
        });
        expect(refreshed.json().fileChunks.at(-1)).toEqual(refreshed.json().lastChunkUploaded);
        expect(refreshed.json().lastChunkUploaded).toMatchObject({
            id: last.id,
            status: 'completed',
        });
        const incomplete = await app.diContainer.cradle.completeUploadSessionHandler.execute({
            applicationId: application.id.value,
            uploadId: first.id,
        });
        expect(incomplete).toEqual(failure(UPLOAD_PARTS_INCOMPLETE));
    });

    test('serializes competing tenants at the staging and merge capacity boundary', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context, {
            environment: { STORAGE_QUOTA: '10' },
        });
        const { application, workspace } = await createApiWorkspace(app);
        const dependencies = app.diContainer.cradle;
        const other = await insertApiApplication(app, {
            id: '8b376e46-c2fc-4f75-a224-5e11f8cf0102',
        });
        const destination = await dependencies.workspacesRepository.insert(
            other.id,
            createWorkspace({
                applicationId: other.id.value,
                id: '8b376e46-c2fc-4f75-a224-5e11f8cf0103',
            })
        );
        const command = {
            applicationId: application.id.value,
            workspaceId: workspace.id.value,
            name: 'upload',
            namespace: 'documents',
            mimeType: 'text/plain',
            totalSizeBytes: 5n,
            autoConfigName: false,
            metadata: {},
        };
        const competing = {
            ...command,
            applicationId: other.id.value,
            workspaceId: destination.id.value,
            totalSizeBytes: 1n,
        };

        // ACT
        const [accepted, denied] = await runConcurrentWrites(
            dependencies,
            (scope) => scope.createUploadSessionHandler.execute(command),
            (scope) => scope.createUploadSessionHandler.execute(competing)
        );
        const simple = await dependencies.uploadSimpleFileHandler.execute({
            ...competing,
            contentType: 'application/octet-stream',
            buffer: Buffer.from('a'),
        });

        // ASSERT
        expect(accepted.ok).toBe(true);
        expect(denied).toEqual(failure(NOT_MUCH_QUOTA_TO_BE_RESERVED));
        expect(simple).toEqual(failure(REQUESTED_QUOTA_EXCEEDED_AVAILABLE));
        expect(await dependencies.uploadSessionModel.count()).toBe(1);
        expect(await dependencies.uploadSessionFileChunkModel.count()).toBe(1);
        expect(await dependencies.diskSpaceService.getSpace()).toMatchObject({ usedBytes: 0n });
        expect(await dependencies.storageRepository.getTotalReservedBytes()).toBe(5n);
    });

    test('counts empty sessions across a tenant and releases a slot on cancellation', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context);
        const { application, workspace } = await createApiWorkspace(app);
        const dependencies = app.diContainer.cradle;
        const command = {
            applicationId: application.id.value,
            workspaceId: workspace.id.value,
            name: 'empty',
            namespace: 'documents',
            mimeType: 'text/plain',
            totalSizeBytes: 0n,
            metadata: {},
            autoConfigName: false,
        };
        for (let index = 0; index < 15; index++) {
            await dependencies.uploadSessionsRepository.insert(
                { applicationId: application.id },
                createUploadSession({
                    applicationId: command.applicationId,
                    workspaceId: command.workspaceId,
                    id: dependencies.idGenerator.generate(),
                    name: `empty-${index}`,
                    totalSizeBytes: '0',
                })
            );
        }

        // ACT
        const [accepted, rejected] = await runConcurrentWrites(
            dependencies,
            (scope) => scope.createUploadSessionHandler.execute(command),
            (scope) => scope.createUploadSessionHandler.execute({ ...command, name: 'another' })
        );
        const session = await dependencies.uploadSessionModel.findOne({
            where: { name: command.name },
            rejectOnEmpty: true,
        });
        const cancelled = await dependencies.cancelUploadSessionHandler.execute({
            applicationId: command.applicationId,
            uploadSessionId: session.id,
        });
        const replacement = await dependencies.createUploadSessionHandler.execute({
            ...command,
            name: 'another',
        });

        // ASSERT
        expect(accepted.ok).toBe(true);
        expect(rejected).toEqual(failure(TOO_MANY_OUTSTANDING_UPLOADS));
        expect(cancelled.ok).toBe(true);
        expect(replacement.ok).toBe(true);
        expect(await dependencies.uploadSessionFileChunkModel.count()).toBe(0);
        expect(await dependencies.storageRepository.getTotalReservedBytes()).toBe(0n);
    });
});
