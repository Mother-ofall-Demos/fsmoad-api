import type { Cradle } from '@fastify/awilix';
import { describe, expect, test } from 'vitest';

import { APPLICATION_NOT_FOUND } from '../../../../../src/application/use-cases/uploads/create-upload-session/create-upload-session.result.ts';
import { failure } from '../../../../../src/domain/shared/result.shared.ts';
import { runConcurrentWrites } from '../../../../helpers/database/concurrent-writes.helper.ts';
import { createIntegrationApp } from '../../../../helpers/database/integration-app.helper.ts';
import {
    createApiApplication,
    createApiWorkspace,
    insertApiApplication,
} from '../../../../helpers/fixtures/api.helper.ts';
import { createApplicationTokenHeaders } from '../../../../helpers/http/api.helper.ts';

describe('Concurrent administrative writes in PostgreSQL', () => {
    test.for(['rename', 'revoke'] as const)(
        'preserves the token name and first revocation when %s commits first',
        async (first, context) => {
            // ARRANGE
            const { app } = await createIntegrationApp(context);
            const dependencies = app.diContainer.cradle;
            const application = await insertApiApplication(app);
            const tokenId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc80';
            const headers = await createApplicationTokenHeaders(app, application.id, {
                id: tokenId,
            });
            const command = { applicationId: application.id.value, tokenId };
            const rename = (scope: Cradle) =>
                scope.adminActionUpdateApplicationTokenByIdForApplicationByIdHandler.execute({
                    ...command,
                    name: 'Renamed token',
                });
            const revoke = (scope: Cradle) =>
                scope.adminActionRevokeApplicationTokenByIdForApplicationByIdHandler.execute(
                    command
                );
            const access = () => app.inject({ method: 'GET', url: '/v1/workspaces', headers });
            const before = await access();
            expect(before.statusCode).toBe(200);
            // The response audit takes a foreign-key lock on the application. Finish it
            // before the writers compete so the blocker probe can use the third connection.
            await app.drainResponseAudits();

            // ACT
            const [initial, final] = await runConcurrentWrites(
                dependencies,
                first === 'rename' ? rename : revoke,
                first === 'rename' ? revoke : rename
            );
            const repeated = await revoke(dependencies);
            const response = await access();

            // ASSERT
            expect(initial.ok).toBe(true);
            expect(final).toMatchObject({
                ok: true,
                value: { name: 'Renamed token', revokedAt: expect.any(String) },
            });
            if (first === 'revoke' && repeated.ok) {
                expect(initial).toMatchObject({
                    value: { revokedAt: repeated.value.revokedAt },
                });
            }
            expect(repeated).toEqual(final);
            expect(response.statusCode).toBe(401);
        }
    );

    test.for([
        { first: 'rename', second: 'suspend', name: 'Renamed', status: 'suspended', quota: '100' },
        { first: 'suspend', second: 'rename', name: 'Renamed', status: 'suspended', quota: '100' },
        { first: 'rename', second: 'delete', name: 'Renamed', status: 'deleted', quota: '100' },
        { first: 'delete', second: 'rename', name: 'Renamed', status: 'deleted', quota: '100' },
        { first: 'quota', second: 'suspend', name: 'Example', status: 'suspended', quota: '200' },
        { first: 'suspend', second: 'quota', name: 'Example', status: 'suspended', quota: '200' },
        { first: 'rename', second: 'quota', name: 'Renamed', status: 'active', quota: '200' },
        { first: 'quota', second: 'rename', name: 'Renamed', status: 'active', quota: '200' },
    ] as const)(
        'preserves both application edits when $first commits before $second',
        async ({ first, second, name, status, quota }, context) => {
            // ARRANGE
            const { app } = await createIntegrationApp(context);
            const { application, headers } = await createApiApplication(app, { quotaBytes: '100' });
            const dependencies = app.diContainer.cradle;
            const applicationId = application.id.value;
            const writes = {
                rename: (scope: Cradle) =>
                    scope.adminActionUpdateApplicationByIdHandler.execute({
                        applicationId,
                        name: 'Renamed',
                    }),
                quota: (scope: Cradle) =>
                    scope.adminActionChangeApplicationQuotaByIdHandler.execute({
                        applicationId,
                        newQuota: 200n,
                    }),
                delete: (scope: Cradle) =>
                    scope.adminActionDeleteApplicationByIdHandler.execute({ applicationId }),
                suspend: (scope: Cradle) =>
                    scope.adminActionUpdateApplicationStatusByIdHandler.execute({
                        applicationId,
                        newStatus: 'suspended',
                    }),
            };
            const access = () => app.inject({ method: 'GET', url: '/v1/workspaces', headers });
            const before = await access();
            expect(before.statusCode).toBe(200);
            await app.drainResponseAudits();

            // ACT
            const [initial, final] = await runConcurrentWrites(
                dependencies,
                writes[first],
                writes[second]
            );
            const stored = await dependencies.applicationsRepository.findById(application.id);
            const response = await access();

            // ASSERT
            expect(initial.ok).toBe(true);
            expect(final.ok).toBe(true);
            if (second !== 'delete') {
                expect(final).toMatchObject({ value: { name, status, quotaBytes: quota } });
            }
            expect(stored?.name.value).toBe(name);
            expect(stored?.status.value).toBe(status);
            expect(stored?.quotaBytes.value).toBe(BigInt(quota));
            expect(response.statusCode).toBe(status === 'active' ? 200 : 401);
        }
    );

    test.for(['suspended', 'deleted'] as const)(
        'rejects a reservation when the application becomes %s before the row lock is granted',
        async (newStatus, context) => {
            // ARRANGE
            const { app } = await createIntegrationApp(context);
            const { application, workspace } = await createApiWorkspace(app);
            const dependencies = app.diContainer.cradle;
            const applicationId = application.id.value;

            // ACT
            const [, reservation] = await runConcurrentWrites(
                dependencies,
                (scope) =>
                    scope.adminActionUpdateApplicationStatusByIdHandler.execute({
                        applicationId,
                        newStatus,
                    }),
                (scope) =>
                    scope.createUploadSessionHandler.execute({
                        applicationId,
                        workspaceId: workspace.id.value,
                        name: 'upload',
                        namespace: 'documents',
                        mimeType: 'text/plain',
                        totalSizeBytes: 3n,
                        metadata: {},
                        autoConfigName: false,
                    })
            );

            // ASSERT
            expect(reservation).toEqual(failure(APPLICATION_NOT_FOUND));
            const stored = await dependencies.applicationsRepository.findById(application.id);
            expect(stored?.reservedBytes.value).toBe(0n);
            expect(await dependencies.uploadSessionModel.count()).toBe(0);
            expect(await dependencies.uploadSessionFileChunkModel.count()).toBe(0);
        }
    );
});
