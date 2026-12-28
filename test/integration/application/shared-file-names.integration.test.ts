import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import { QueryTypes } from 'sequelize';
import { describe, expect, test } from 'vitest';

import { failure } from '../../../src/domain/shared/result.shared.ts';
import { FILE_STATUS } from '../../../src/domain/types/file/status.type.ts';
import { createBarrier } from '../../helpers/concurrency/barrier.helper.ts';
import { waitForPostgresBlocker } from '../../helpers/database/wait-for-blocker.helper.ts';
import { createFile } from '../../helpers/factories/file.helper.ts';
import { createUploadSession } from '../../helpers/factories/upload-session.helper.ts';
import { createWorkspace } from '../../helpers/factories/workspace.helper.ts';
import {
    createSharedFileNamesIntegrationFixture,
    createSharedNameEntry,
    saveSharedNameFile,
} from '../../helpers/fixtures/integration/shared-file-names.helper.ts';
import { useIntegrationFixture } from '../../helpers/shared/integration-fixture.helper.ts';

describe('shared file names in application handlers', () => {
    const integrationFixture = useIntegrationFixture(createSharedFileNamesIntegrationFixture);

    describe.each(['file', 'session'] as const)('create %s with existing files', (kind) => {
        test.each([
            [FILE_STATUS.PENDING, null, true],
            [FILE_STATUS.PROCESSING, null, true],
            [FILE_STATUS.READY, null, true],
            [FILE_STATUS.FAILED, null, false],
            [FILE_STATUS.DELETED, null, true],
            [FILE_STATUS.DELETED, new Date('2026-11-20T10:00:00.000Z'), false],
            [FILE_STATUS.READY, new Date('2026-11-20T10:00:00.000Z'), true],
        ] as const)(
            'checks %s files with purgedAt=%s (reserved=%s)',
            async (status, purgedAt, reserved) => {
                // ARRANGE
                const { app, workspace } = integrationFixture();
                const dependencies = app.diContainer.cradle;
                const scope = {
                    applicationId: workspace.applicationId,
                    workspaceId: workspace.id,
                };
                const existing = await dependencies.filesRepository.insert(
                    scope,
                    createFile({
                        applicationId: workspace.applicationId.value,
                        workspaceId: workspace.id.value,
                        name: 'shared-name',
                        status,
                        purgedAt,
                        sizeBytes: 4n,
                    })
                );

                // ACT
                const result = await createSharedNameEntry(kind, dependencies, workspace);

                // ASSERT
                if (reserved) {
                    expect(result).toEqual(failure('file_name_already_exists'));
                } else {
                    expect(result).toMatchObject({
                        ok: true,
                        value: { name: 'shared-name', namespace: 'documents' },
                    });
                }
                expect(await dependencies.filesRepository.findById(scope, existing.id)).toEqual(
                    existing
                );
            }
        );
    });

    describe.each(['rename', 'move', 'move batch'] as const)(
        '%s with released filenames',
        (operation) => {
            test.each([
                [FILE_STATUS.FAILED, null],
                [FILE_STATUS.DELETED, new Date('2026-11-20T10:00:00.000Z')],
            ] as const)('allows reusing a %s filename', async (status, purgedAt) => {
                // ARRANGE
                const { app, workspace } = integrationFixture();
                const dependencies = app.diContainer.cradle;
                const scope = {
                    applicationId: workspace.applicationId,
                    workspaceId: workspace.id,
                };
                const existing = await dependencies.filesRepository.insert(
                    scope,
                    createFile({
                        applicationId: scope.applicationId.value,
                        workspaceId: scope.workspaceId.value,
                        name: 'shared-name',
                        status,
                        purgedAt,
                        sizeBytes: 4n,
                    })
                );
                const sourceWorkspace =
                    operation === 'rename'
                        ? workspace
                        : await dependencies.workspacesRepository.insert(
                              scope.applicationId,
                              createWorkspace({
                                  id: randomUUID(),
                                  applicationId: scope.applicationId.value,
                                  name: 'source',
                                  slug: 'source',
                              })
                          );
                const source = await dependencies.filesRepository.insert(
                    { ...scope, workspaceId: sourceWorkspace.id },
                    createFile({
                        id: randomUUID(),
                        objectId: randomUUID(),
                        applicationId: scope.applicationId.value,
                        workspaceId: sourceWorkspace.id.value,
                        name: operation === 'rename' ? 'original-name' : 'shared-name',
                        sizeBytes: 4n,
                    })
                );

                let result;
                // ACT
                if (operation === 'rename') {
                    result = await dependencies.updateFileByIdHandler.execute({
                        applicationId: scope.applicationId.value,
                        fileId: source.id.value,
                        name: 'shared-name',
                        autoConfigName: false,
                    });
                } else if (operation === 'move') {
                    result = await dependencies.updateFileWorkspaceHandler.execute({
                        applicationId: scope.applicationId.value,
                        fileId: source.id.value,
                        currentWorkspaceId: sourceWorkspace.id.value,
                        newWorkspaceId: workspace.id.value,
                    });
                } else {
                    result = await dependencies.deleteWorkspaceByIdHandler.execute({
                        applicationId: scope.applicationId.value,
                        workspaceId: sourceWorkspace.id.value,
                        force: false,
                        moveFilesTo: workspace.id.value,
                        autoConfigureConflictedFilenames: false,
                    });
                }

                // ASSERT
                expect(result.ok).toBe(true);
                expect(await dependencies.filesRepository.findById(scope, source.id)).toMatchObject(
                    {
                        name: { value: 'shared-name' },
                        workspaceId: workspace.id,
                    }
                );
                expect(await dependencies.filesRepository.findById(scope, existing.id)).toEqual(
                    existing
                );
            });
        }
    );

    test.each([
        ['created', true],
        ['uploading', true],
        ['committing', true],
        ['completed', true],
        ['aborted', false],
        ['expired', false],
        ['failed', false],
    ] as const)(
        'creates sessions respecting %s reservations (reserved=%s)',
        async (status, reserved) => {
            // ARRANGE
            const { app, workspace } = integrationFixture();
            const dependencies = app.diContainer.cradle;
            await dependencies.uploadSessionsRepository.insert(
                { applicationId: workspace.applicationId },
                createUploadSession({
                    applicationId: workspace.applicationId.value,
                    workspaceId: workspace.id.value,
                    name: 'shared-name',
                    totalSizeBytes: '8',
                    status,
                })
            );

            // ACT
            const result = await createSharedNameEntry('session', dependencies, workspace);

            // ASSERT
            expect(result).toMatchObject(
                reserved
                    ? failure('file_name_already_exists')
                    : { ok: true, value: { name: 'shared-name' } }
            );
        }
    );

    describe.each(['create', 'rename'] as const)('%s file with upload sessions', (operation) => {
        test.each([
            ['created', true],
            ['uploading', true],
            ['committing', true],
            ['completed', true],
            ['aborted', false],
            ['expired', false],
            ['failed', false],
        ] as const)(
            'checks name reservation for %s sessions (reserved=%s)',
            async (status, reserved) => {
                // ARRANGE
                const { app, workspace } = integrationFixture();
                const dependencies = app.diContainer.cradle;
                await dependencies.uploadSessionsRepository.insert(
                    { applicationId: workspace.applicationId },
                    createUploadSession({
                        applicationId: workspace.applicationId.value,
                        workspaceId: workspace.id.value,
                        name: 'shared-name',
                        namespace: 'documents',
                        totalSizeBytes: '8',
                        status,
                    })
                );

                // ACT
                const result = await saveSharedNameFile(
                    operation,
                    app.diContainer.cradle,
                    workspace
                );

                // ASSERT
                if (reserved) {
                    expect(result).toEqual(failure('file_name_already_exists'));
                } else {
                    expect(result).toMatchObject({
                        ok: true,
                        value: { name: 'shared-name', namespace: 'documents' },
                    });
                }
                const expectedFiles = reserved
                    ? []
                    : [{ name: 'shared-name', namespace: 'documents' }];
                if (reserved && operation === 'rename') {
                    expectedFiles.push({ name: 'original-name', namespace: 'original' });
                }
                expect(
                    await dependencies.fileModel.findAll({
                        attributes: ['name', 'namespace'],
                        raw: true,
                    })
                ).toEqual(expectedFiles);
            }
        );

        test.each(['workspace', 'namespace', 'name'] as const)(
            'allows a completed session with a different %s',
            async (difference) => {
                // ARRANGE
                const { app, workspace } = integrationFixture();
                const dependencies = app.diContainer.cradle;
                const sessionWorkspace =
                    difference === 'workspace'
                        ? await dependencies.workspacesRepository.insert(
                              workspace.applicationId,
                              createWorkspace({
                                  id: randomUUID(),
                                  applicationId: workspace.applicationId.value,
                                  name: 'other',
                                  slug: 'other',
                              })
                          )
                        : workspace;
                await dependencies.uploadSessionsRepository.insert(
                    { applicationId: workspace.applicationId },
                    createUploadSession({
                        applicationId: workspace.applicationId.value,
                        workspaceId: sessionWorkspace.id.value,
                        name: difference === 'name' ? 'other-name' : 'shared-name',
                        namespace: difference === 'namespace' ? 'other' : 'documents',
                        status: 'completed',
                    })
                );

                // ACT
                const actual = await saveSharedNameFile(
                    operation,
                    app.diContainer.cradle,
                    workspace
                );

                // ASSERT
                expect(actual).toMatchObject({
                    ok: true,
                    value: { name: 'shared-name', namespace: 'documents' },
                });
            }
        );

        test('adds a suffix when a completed session reserves the requested name', async () => {
            // ARRANGE
            const { app, workspace } = integrationFixture();
            const dependencies = app.diContainer.cradle;
            await dependencies.uploadSessionsRepository.insert(
                { applicationId: workspace.applicationId },
                createUploadSession({
                    applicationId: workspace.applicationId.value,
                    workspaceId: workspace.id.value,
                    name: 'shared-name',
                    namespace: 'documents',
                    status: 'completed',
                })
            );

            // ACT
            const actual = await saveSharedNameFile(
                operation,
                app.diContainer.cradle,
                workspace,
                true
            );

            // ASSERT
            expect(actual).toMatchObject({
                ok: true,
                value: { name: expect.stringMatching(/^shared-name-\d{4}$/) },
            });
        });
    });

    test.each([
        ['session', 'commit'],
        ['session', 'rollback'],
        ['file', 'commit'],
    ] as const)(
        'serializes competing creations after a %s transaction %s',
        async (firstKind, outcome) => {
            // ARRANGE
            const { app, workspace } = integrationFixture();
            const dependencies = app.diContainer.cradle;
            const ready = createBarrier();
            const finish = createBarrier();
            let firstPid: number | undefined;
            let firstError: unknown;
            let secondError: unknown;
            // ACT
            const first = dependencies.dbTransaction
                .execute(async (transaction) => {
                    const context = transaction.dbTransactionContext;
                    assert.ok(context);
                    const [connection] = await dependencies.dbInstance.query<{ pid: number }>(
                        'SELECT pg_backend_pid() AS pid',
                        { transaction: context.transaction, type: QueryTypes.SELECT }
                    );
                    assert.ok(connection);
                    firstPid = connection.pid;
                    const result = await createSharedNameEntry(firstKind, transaction, workspace);
                    assert.ok(result.ok);
                    ready.release();
                    await finish.promise;
                    return outcome === 'rollback' ? failure('test_rollback') : result;
                })
                .catch((error: unknown) => {
                    firstError = error;
                    ready.release();
                    return failure('unexpected_failure');
                });

            await ready.promise;
            // ASSERT
            expect(firstError).toBeUndefined();
            assert.ok(firstPid);
            const secondKind = firstKind === 'file' ? 'session' : 'file';
            const second = createSharedNameEntry(secondKind, dependencies, workspace).catch(
                (error: unknown) => {
                    secondError = error;
                    return failure('unexpected_failure');
                }
            );
            try {
                await waitForPostgresBlocker(dependencies.dbInstance, firstPid);
            } finally {
                finish.release();
                await Promise.all([first, second]);
            }

            const [firstResult, secondResult] = await Promise.all([first, second]);
            expect(firstError).toBeUndefined();
            expect(secondError).toBeUndefined();
            expect(firstResult.ok).toBe(outcome === 'commit');
            expect(secondResult.ok).toBe(outcome === 'rollback');
            if (outcome === 'commit')
                expect(secondResult).toEqual(failure('file_name_already_exists'));
            const winner = outcome === 'commit' ? firstKind : secondKind;
            expect(await dependencies.fileModel.count()).toBe(winner === 'file' ? 1 : 0);
            expect(await dependencies.uploadSessionModel.count()).toBe(
                winner === 'session' ? 1 : 0
            );
            expect(
                await dependencies.applicationsRepository.findById(workspace.applicationId)
            ).toMatchObject({
                usedBytes: { value: winner === 'file' ? 4n : 0n },
                reservedBytes: { value: winner === 'session' ? 8n : 0n },
            });
        }
    );

    test('checks session reservations during file renames and workspace moves', async () => {
        // ARRANGE
        const { app, workspace } = integrationFixture();
        const dependencies = app.diContainer.cradle;
        expect(await createSharedNameEntry('session', dependencies, workspace)).toMatchObject({
            ok: true,
        });
        const scope = { applicationId: workspace.applicationId, workspaceId: workspace.id };
        const file = await dependencies.filesRepository.insert(
            scope,
            createFile({
                applicationId: scope.applicationId.value,
                workspaceId: scope.workspaceId.value,
                name: 'available-name',
                sizeBytes: 4n,
            })
        );
        const rename = {
            applicationId: scope.applicationId.value,
            fileId: file.id.value,
            name: 'shared-name',
            autoConfigName: false,
        };

        // ACT
        const actual = await dependencies.updateFileByIdHandler.execute(rename);

        // ASSERT
        expect(actual).toEqual(failure('file_name_already_exists'));
        expect(
            await dependencies.updateFileByIdHandler.execute({ ...rename, autoConfigName: true })
        ).toMatchObject({ ok: true });
        const other = await dependencies.workspacesRepository.insert(
            scope.applicationId,
            createWorkspace({
                id: randomUUID(),
                applicationId: scope.applicationId.value,
                name: 'other',
                slug: 'other',
            })
        );
        const source = await dependencies.filesRepository.insert(
            { applicationId: scope.applicationId, workspaceId: other.id },
            createFile({
                id: randomUUID(),
                objectId: randomUUID(),
                applicationId: scope.applicationId.value,
                workspaceId: other.id.value,
                name: 'shared-name',
                sizeBytes: 4n,
            })
        );

        expect(
            await dependencies.updateFileWorkspaceHandler.execute({
                applicationId: scope.applicationId.value,
                fileId: source.id.value,
                currentWorkspaceId: other.id.value,
                newWorkspaceId: workspace.id.value,
            })
        ).toEqual(failure('file_name_already_exists'));
        expect(
            await dependencies.deleteWorkspaceByIdHandler.execute({
                applicationId: scope.applicationId.value,
                workspaceId: other.id.value,
                force: false,
                moveFilesTo: workspace.id.value,
                autoConfigureConflictedFilenames: false,
            })
        ).toEqual(failure('file_name_already_exists'));
        expect(
            await dependencies.workspacesRepository.findById(scope.applicationId, other.id)
        ).not.toBeNull();
        const stored = await dependencies.filesRepository.findByIdForApplication(
            scope.applicationId,
            source.id
        );
        expect(stored?.workspaceId).toEqual(other.id);
    });
});
