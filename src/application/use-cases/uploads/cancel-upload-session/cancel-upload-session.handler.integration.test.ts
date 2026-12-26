import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { describe, expect, test } from 'vitest';

import { createIntegrationApp } from '../../../../../test/helpers/database/integration-app.helper.ts';
import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import { createWorkspace } from '../../../../../test/helpers/factories/workspace.helper.ts';
import { setApplicationAccounting } from '../../../../../test/helpers/http/api.helper.ts';
import { useIntegrationFixture } from '../../../../../test/helpers/shared/integration-fixture.helper.ts';
import { success } from '../../../../domain/shared/result.shared.ts';
import { Id as UploadSessionId } from '../../../../domain/value-objects/upload-session/session-id.vo.ts';
import { UPLOAD_SESSIONS_TABLE } from '../../../../infrastructure/db/tables.ts';

describe('CancelUploadSessionHandler in PostgreSQL', () => {
    const integrationFixture = useIntegrationFixture(createIntegrationApp);

    test('cleans rolled-back preparation only after cancellation commits and can repeat cleanup', async () => {
        // ARRANGE
        const { app } = integrationFixture();
        const {
            applicationsRepository,
            workspacesRepository,
            uploadSessionsRepository,
            createUploadSessionHandler,
            uploadSessionPartFileChunkUploadHandler,
            completeUploadSessionHandler,
            cancelUploadSessionHandler,
            storageGeneratorService,
            storageHandlerService,
            dbInstance,
            appConfig,
        } = app.diContainer.cradle;
        const application = await applicationsRepository.insert(
            createApplication({ quotaBytes: 1024n })
        );
        const workspace = await workspacesRepository.insert(
            application.id,
            createWorkspace({ applicationId: application.id.value })
        );
        await setApplicationAccounting(app, application.id, { usedBytes: 17n, reservedBytes: 12n });
        const bytes = Buffer.from('prepared upload bytes');
        const created = await createUploadSessionHandler.execute({
            applicationId: application.id.value,
            workspaceId: workspace.id.value,
            name: 'prepared-upload',
            namespace: 'documents',
            mimeType: 'application/pdf',
            totalSizeBytes: BigInt(bytes.length),
            metadata: {},
            autoConfigName: false,
        });
        if (!created.ok) throw new Error(created.reason);
        const uploadId = UploadSessionId.from(created.value.id);
        const command = { applicationId: application.id.value, uploadSessionId: uploadId.value };
        const part = await uploadSessionPartFileChunkUploadHandler.execute({
            ...command,
            partNumber: 1,
            chunkData: bytes,
        });
        expect(part.ok).toBe(true);
        const partObjectName = storageGeneratorService.generateFileStagePartObjectId(
            uploadId.value,
            storageGeneratorService.generateFileStagePartName(1)
        );
        const mergedPath = path.join(
            appConfig.storage.path,
            'staging',
            storageGeneratorService.generateFileMergedName(uploadId.value)
        );
        const partsDirectory = path.join(appConfig.storage.path, 'staging', uploadId.value);
        const query = dbInstance.getQueryInterface();
        const constraint = 'uploadCancellationTestKeepUploading';
        await query.addConstraint(UPLOAD_SESSIONS_TABLE, {
            type: 'check',
            name: constraint,
            fields: ['status'],
            where: { status: 'uploading' },
        });

        // ACT
        try {
            await expect(
                completeUploadSessionHandler.execute({
                    applicationId: application.id.value,
                    uploadId: uploadId.value,
                })
            ).rejects.toThrow();
            expect(
                await uploadSessionsRepository.findById({ applicationId: application.id }, uploadId)
            ).toMatchObject({
                status: { value: 'uploading' },
                filePublicationMetadata: { value: null },
            });
            await expect(readFile(mergedPath)).resolves.toEqual(bytes);

            await expect(cancelUploadSessionHandler.execute(command)).rejects.toThrow();
            await expect(readFile(mergedPath)).resolves.toEqual(bytes);
            await expect(storageHandlerService.read(partObjectName, 'staging')).resolves.toEqual(
                bytes
            );
            expect(await applicationsRepository.findById(application.id)).toMatchObject({
                reservedBytes: { value: 12n + BigInt(bytes.length) },
                usedBytes: { value: 17n },
            });
        } finally {
            await query.removeConstraint(UPLOAD_SESSIONS_TABLE, constraint);
        }

        // ASSERT
        for (let attempt = 0; attempt < 2; attempt++) {
            await expect(cancelUploadSessionHandler.execute(command)).resolves.toEqual(
                success(null)
            );
            await expect(readFile(mergedPath)).rejects.toMatchObject({ code: 'ENOENT' });
            await expect(readdir(partsDirectory)).rejects.toMatchObject({ code: 'ENOENT' });
            expect(
                await uploadSessionsRepository.findById({ applicationId: application.id }, uploadId)
            ).toMatchObject({ status: { value: 'aborted' } });
            expect(await applicationsRepository.findById(application.id)).toMatchObject({
                reservedBytes: { value: 12n },
                usedBytes: { value: 17n },
            });
        }
    });
});
