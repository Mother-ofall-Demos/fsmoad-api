import { randomUUID } from 'node:crypto';

import { QueryTypes } from 'sequelize';
import { describe, expect, test } from 'vitest';

import { createFile } from '../../../../../test/helpers/factories/file.helper.ts';
import { createFilesRepositoryIntegrationFixture } from '../../../../../test/helpers/fixtures/integration/files.helper.ts';
import { useIntegrationFixture } from '../../../../../test/helpers/shared/integration-fixture.helper.ts';
import { DomainError, EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { FileNameAlreadyExistsError } from '../../../../domain/errors/file.errors.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { FILE_STATUS } from '../../../../domain/types/file/status.type.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { RowVersion } from '../../../../domain/value-objects/file/row-version.vo.ts';
import { FILES_TABLE } from '../../tables.ts';

describe('SequelizeFilesRepository in PostgreSQL', () => {
    const integrationFixture = useIntegrationFixture(createFilesRepositoryIntegrationFixture);

    test.each(
        Object.values(FILE_STATUS).flatMap((status) =>
            [null, new Date('2026-11-20T10:00:00.000Z')].map((purgedAt) => ({ status, purgedAt }))
        )
    )(
        'reserves names consistently for $status files with purgedAt=$purgedAt',
        async ({ status, purgedAt }) => {
            // ARRANGE
            const { app, scope, workspace } = integrationFixture();
            const { filesRepository } = app.diContainer.cradle;
            const existing = await filesRepository.insert(
                scope,
                createFile({
                    id: randomUUID(),
                    objectId: randomUUID(),
                    applicationId: scope.applicationId.value,
                    workspaceId: scope.workspaceId.value,
                    name: 'status-name',
                    status,
                    purgedAt,
                })
            );
            const reserved =
                status !== FILE_STATUS.FAILED && !(status === FILE_STATUS.DELETED && purgedAt);
            // ACT
            const actual = await filesRepository.existsByName(
                scope,
                existing.namespace,
                existing.name
            );

            // ASSERT
            expect(actual).toBe(reserved);
            expect(
                await filesRepository.existsByName(
                    scope,
                    existing.namespace,
                    existing.name,
                    existing.id
                )
            ).toBe(false);
            const replacement = createFile({
                id: randomUUID(),
                objectId: randomUUID(),
                applicationId: scope.applicationId.value,
                workspaceId: scope.workspaceId.value,
                name: existing.name.value,
            });

            if (reserved) {
                await expect(filesRepository.insert(scope, replacement)).rejects.toBeInstanceOf(
                    FileNameAlreadyExistsError
                );
            } else {
                await expect(filesRepository.insert(scope, replacement)).resolves.toEqual(
                    replacement
                );
                expect(
                    await filesRepository.existsByName(
                        scope,
                        replacement.namespace,
                        replacement.name,
                        replacement.id
                    )
                ).toBe(false);
                expect(
                    await filesRepository.findByWorkspaceAndPath(
                        scope.applicationId,
                        scope.workspaceId,
                        replacement.namespace,
                        replacement.name,
                        replacement.extension
                    )
                ).toMatchObject({ id: replacement.id });
                expect(
                    await filesRepository.findByWorkspaceSlugAndFileName(
                        scope.applicationId,
                        workspace.slug,
                        replacement.name,
                        replacement.extension
                    )
                ).toEqual([expect.objectContaining({ id: replacement.id })]);
            }
            expect(await filesRepository.findById(scope, existing.id)).toEqual(existing);
        }
    );

    test('only soft-deletes ready files in scope and rolls back the deletion with its transaction', async () => {
        // ARRANGE
        const { app, destinationScope, file, scope } = integrationFixture();
        const { filesRepository, dbTransaction, fileMapper } = app.diContainer.cradle;
        // ACT
        const actual = filesRepository.delete(destinationScope, file.id);

        // ASSERT
        await expect(actual).rejects.toEqual(new EntityNotFoundError('File', file.id.value));

        await dbTransaction.execute(async ({ filesRepository: transactionalFiles }) => {
            const staleVersion = RowVersion.from(file.rowVersion.value - 1n);
            await expect(transactionalFiles.delete(scope, file.id, staleVersion)).rejects.toEqual(
                new EntityNotFoundError('File', file.id.value)
            );
            expect(await transactionalFiles.findById(scope, file.id)).toEqual(file);

            const startedAt = Date.now();
            await transactionalFiles.delete(scope, file.id);
            const deleted = await transactionalFiles.findById(scope, file.id);
            if (!deleted?.deletedAt) throw new Error('Missing persisted deletion timestamp');
            expect(deleted.deletedAt.getTime()).toBeGreaterThanOrEqual(startedAt);
            expect(deleted.deletedAt.getTime()).toBeLessThanOrEqual(Date.now());
            const retentionUntil = new Date(deleted.deletedAt);
            retentionUntil.setUTCDate(retentionUntil.getUTCDate() + 7);
            expect(fileMapper.toPersistence(deleted)).toEqual({
                ...fileMapper.toPersistence(file),
                status: FILE_STATUS.DELETED,
                rowVersion: (file.rowVersion.value + 1n).toString(),
                deletedAt: deleted.deletedAt,
                updatedAt: deleted.deletedAt,
                retentionUntil,
            });
            await expect(transactionalFiles.delete(scope, file.id)).rejects.toEqual(
                new EntityNotFoundError('File', file.id.value)
            );
            expect(await filesRepository.findById(scope, file.id)).toEqual(file);
            return failure('rollback');
        });

        expect(await filesRepository.findById(scope, file.id)).toEqual(file);
    });

    test('permanently deletes ready and soft-deleted files in the scoped workspace', async () => {
        // ARRANGE
        const { app, scope, destinationScope, file } = integrationFixture();
        const { filesRepository } = app.diContainer.cradle;
        const deletedFile = await filesRepository.insert(
            scope,
            createFile({
                id: randomUUID(),
                objectId: randomUUID(),
                applicationId: scope.applicationId.value,
                workspaceId: scope.workspaceId.value,
                name: 'deleted-file',
                status: FILE_STATUS.DELETED,
                deletedAt: new Date('2026-11-11T10:00:00.000Z'),
                retentionUntil: new Date('2026-11-18T10:00:00.000Z'),
            })
        );
        const sibling = await filesRepository.insert(
            destinationScope,
            createFile({
                id: randomUUID(),
                objectId: randomUUID(),
                applicationId: destinationScope.applicationId.value,
                workspaceId: destinationScope.workspaceId.value,
            })
        );

        // ACT
        await filesRepository.hardDeleteBatch({
            ...scope,
            applicationId: ApplicationId.from(randomUUID()),
        });
        // ASSERT
        expect(await filesRepository.findById(scope, file.id)).toEqual(file);
        expect(await filesRepository.findById(scope, deletedFile.id)).toEqual(deletedFile);

        await filesRepository.hardDeleteBatch(scope);

        expect(await filesRepository.findById(scope, file.id)).toBeNull();
        expect(await filesRepository.findById(scope, deletedFile.id)).toBeNull();
        await expect(filesRepository.hardDeleteBatch(scope)).resolves.toBeUndefined();
        expect(await filesRepository.findById(destinationScope, sibling.id)).toEqual(sibling);
    });

    test('rolls back a batch hard delete with its transaction', async () => {
        // ARRANGE
        const { app, scope, file } = integrationFixture();
        const { dbTransaction, filesRepository } = app.diContainer.cradle;

        // ACT
        await dbTransaction.execute(async ({ filesRepository: transactionalFiles }) => {
            await transactionalFiles.hardDeleteBatch(scope);
            expect(await transactionalFiles.findById(scope, file.id)).toBeNull();
            expect(await filesRepository.findById(scope, file.id)).toEqual(file);
            return failure('rollback');
        });

        // ASSERT
        expect(await filesRepository.findById(scope, file.id)).toEqual(file);
    });

    test('restores an unpurged file in scope and persists the new timestamp', async () => {
        // ARRANGE
        const { app, scope, file, destinationScope, workspace } = integrationFixture();
        const { filesRepository, fileMapper } = app.diContainer.cradle;
        await filesRepository.delete(scope, file.id);
        await expect(filesRepository.restore(destinationScope, file.id)).rejects.toEqual(
            new EntityNotFoundError('File', file.id.value)
        );

        // ACT
        const startedAt = Date.now();
        const restored = await filesRepository.restore(scope, file.id);

        // ASSERT
        expect(restored.updatedAt.getTime()).toBeGreaterThanOrEqual(startedAt);
        expect(restored.updatedAt.getTime()).toBeLessThanOrEqual(Date.now());
        const expected = {
            ...fileMapper.toPersistence(file),
            updatedAt: restored.updatedAt,
            rowVersion: (file.rowVersion.value + 1n).toString(),
        };

        expect(restored.workspace).toEqual(workspace);
        expect(fileMapper.toPersistence(restored)).toEqual(expected);
        expect(await filesRepository.findById(scope, file.id)).toEqual(
            fileMapper.toDomain(expected)
        );
    });

    test('rejects a restore when the database row has a purge timestamp', async () => {
        // ARRANGE
        const { app, file, scope } = integrationFixture();
        const { filesRepository, fileMapper } = app.diContainer.cradle;
        const deleted = fileMapper.toDomain({
            ...fileMapper.toPersistence(file),
            status: FILE_STATUS.DELETED,
            deletedAt: new Date('2026-11-20T10:00:00.000Z'),
            retentionUntil: new Date('2026-11-27T10:00:00.000Z'),
            purgedAt: new Date('2026-11-28T10:00:00.000Z'),
        });
        await filesRepository.update(scope, deleted);

        // ACT
        const actual = filesRepository.restore(scope, file.id);

        // ASSERT
        await expect(actual).rejects.toEqual(new EntityNotFoundError('File', file.id.value));
        expect(await filesRepository.findById(scope, file.id)).toEqual(deleted);
    });

    test('lists files with workspace details, pagination, and literal search filters', async () => {
        // ARRANGE
        const { app, destinationScope, scope, file, workspace, destination } = integrationFixture();
        const { filesRepository } = app.diContainer.cradle;
        const sibling = await filesRepository.insert(
            destinationScope,
            createFile({
                id: randomUUID(),
                objectId: randomUUID(),
                applicationId: scope.applicationId.value,
                workspaceId: destinationScope.workspaceId.value,
            })
        );
        const listScope = { applicationId: scope.applicationId };
        const fileWithWorkspace = expect.objectContaining({ id: file.id, workspace });
        // ACT
        const list = await filesRepository.getAll(listScope);
        // ASSERT
        expect(list.data).toEqual(
            expect.arrayContaining([
                fileWithWorkspace,
                expect.objectContaining({ id: sibling.id, workspace: destination }),
            ])
        );
        expect(list.pagination.totalRecords).toBe(2);

        const filtered = await filesRepository.getAll(
            listScope,
            { limit: 1 },
            {
                workspaceId: scope.workspaceId,
                namespace: file.namespace,
                mimeType: file.mimeType,
                extension: file.extension,
                status: file.status,
                q: ' EXAMPLE-FILE ',
            }
        );
        expect(filtered.data).toEqual([fileWithWorkspace]);
        expect(filtered.pagination).toMatchObject({ limit: 1, totalRecords: 1 });
        const nonMatching = createFile({
            namespace: 'archive',
            mimeType: 'text/plain',
            extension: 'txt',
            status: FILE_STATUS.DELETED,
        });
        for (const filters of [
            { namespace: nonMatching.namespace },
            { mimeType: nonMatching.mimeType },
            { extension: nonMatching.extension },
            { status: nonMatching.status },
            { q: 'example%' },
        ]) {
            const page = await filesRepository.getAll(listScope, {}, filters);
            expect(page.data).toEqual([]);
        }
        const foreignList = await filesRepository.getAll({
            applicationId: ApplicationId.from(randomUUID()),
        });
        expect(foreignList.data).toEqual([]);
    });

    test('finds a file with its workspace only within the requested application', async () => {
        // ARRANGE
        const { app, scope, file, workspace } = integrationFixture();
        const { filesRepository } = app.diContainer.cradle;

        // ACT
        const actual = await filesRepository.findByIdForApplication(scope.applicationId, file.id);

        // ASSERT
        expect(actual).toEqual(expect.objectContaining({ id: file.id, workspace }));
        expect(
            await filesRepository.findByIdForApplication(ApplicationId.from(randomUUID()), file.id)
        ).toBeNull();
    });

    test('locks only application-scoped files for the lifetime of the transaction', async () => {
        // ARRANGE
        const { app, scope, file } = integrationFixture();
        const { filesRepository, dbTransaction, dbInstance } = app.diContainer.cradle;
        // ACT
        const actual = filesRepository.findByIdForUpdate(scope.applicationId, file.id);

        // ASSERT
        await expect(actual).rejects.toThrow('File row locking requires a transaction');

        const lockFromAnotherConnection = () =>
            dbInstance.query(`SELECT id FROM "${FILES_TABLE}" WHERE id = :id FOR UPDATE NOWAIT`, {
                type: QueryTypes.SELECT,
                replacements: { id: file.id.value },
                transaction: null,
            });

        await dbTransaction.execute(async ({ filesRepository: transactionalFiles }) => {
            expect(
                await transactionalFiles.findByIdForUpdate(
                    ApplicationId.from(randomUUID()),
                    file.id
                )
            ).toBeNull();
            expect(
                await transactionalFiles.findByIdForUpdate(scope.applicationId, file.id)
            ).toEqual(file);
            await expect(lockFromAnotherConnection()).rejects.toMatchObject({
                parent: { code: '55P03' },
            });
            return success(null);
        });
        await expect(lockFromAnotherConnection()).resolves.toEqual([{ id: file.id.value }]);
    });

    test('persists a scoped file update and returns the associated workspace', async () => {
        // ARRANGE
        const { app, file, scope, workspace } = integrationFixture();
        const { filesRepository, fileMapper } = app.diContainer.cradle;
        const record = {
            ...fileMapper.toPersistence(file),
            name: 'renamed-file',
            searchTerm: 'renamed-file documents application/pdf pdf',
            updatedAt: new Date('2026-11-12T10:00:00.000Z'),
        };
        const changed = fileMapper.toDomain(record);

        // ACT
        const updated = await filesRepository.update(scope, changed);

        // ASSERT
        expect(updated.workspace).toEqual(workspace);
        expect(fileMapper.toPersistence(updated)).toEqual(record);
        expect(await filesRepository.findById(scope, file.id)).toEqual(changed);
    });

    test('persists only file details and returns the associated workspace', async () => {
        // ARRANGE
        const { app, file, scope, workspace } = integrationFixture();
        const { filesRepository, fileMapper } = app.diContainer.cradle;
        const original = fileMapper.toPersistence(file);
        const expected = {
            ...original,
            name: 'renamed-file',
            namespace: 'archive',
            metadata: { reviewed: true },
            searchTerm: 'renamed-file archive application/pdf pdf',
            updatedAt: new Date('2026-11-12T10:00:00.000Z'),
        };
        const changed = fileMapper.toDomain({
            ...expected,
            mimeType: 'text/plain',
            extension: 'txt',
            checksum: 'b'.repeat(64),
            sizeBytes: '1',
            status: FILE_STATUS.DELETED,
            rowVersion: '0',
        });

        // ACT
        const updated = await filesRepository.updateDetails(scope, changed);

        // ASSERT
        expect(updated.workspace).toEqual(workspace);
        expect(fileMapper.toPersistence(updated)).toEqual(expected);
        expect(await filesRepository.findById(scope, file.id)).toEqual(
            fileMapper.toDomain(expected)
        );
    });

    test.each(['applicationId', 'workspaceId'] as const)(
        'rejects a details update outside the authorized %s scope',
        async (field) => {
            // ARRANGE
            const { app, file, scope } = integrationFixture();
            const { filesRepository, fileMapper } = app.diContainer.cradle;
            const changed = fileMapper.toDomain({
                ...fileMapper.toPersistence(file),
                [field]: randomUUID(),
            });

            // ACT
            const actual = filesRepository.updateDetails(scope, changed);

            // ASSERT
            await expect(actual).rejects.toEqual(
                new DomainError('File belongs to a different application or workspace')
            );
            expect(await filesRepository.findById(scope, file.id)).toEqual(file);
        }
    );

    test('moves the file and applies the supplied timestamp while preserving other fields', async () => {
        // ARRANGE
        const { app, file, destinationScope, scope, destination } = integrationFixture();
        const { filesRepository, fileMapper } = app.diContainer.cradle;
        const record = fileMapper.toPersistence(file);
        const updatedAt = new Date('2026-11-12T10:00:00.000Z');
        const workspaceId = destinationScope.workspaceId.value;
        const changed = fileMapper.toDomain({
            ...record,
            workspaceId,
            objectId: randomUUID(),
            name: 'changed-file',
            namespace: 'changed',
            mimeType: 'text/plain',
            extension: 'txt',
            searchTerm: 'changed-file changed text/plain txt',
            checksum: 'b'.repeat(64),
            metadata: { changed: true },
            sizeBytes: '1',
            status: FILE_STATUS.DELETED,
            rowVersion: '0',
            createdAt: new Date('2020-01-01T00:00:00.000Z'),
            updatedAt,
            deletedAt: updatedAt,
            retentionUntil: new Date('2026-12-12T10:00:00.000Z'),
            purgedAt: updatedAt,
        });
        const expected = fileMapper.toDomain({ ...record, workspaceId, updatedAt });

        // ACT
        const updated = await filesRepository.updateWorkspace(scope, changed);
        // ASSERT
        expect(updated.workspace).toEqual(destination);
        expect(fileMapper.toPersistence(updated)).toEqual({ ...record, workspaceId, updatedAt });
        expect(await filesRepository.findById(scope, file.id)).toBeNull();
        expect(await filesRepository.findById(destinationScope, file.id)).toEqual(expected);
    });

    test('moves all files in the scoped workspace and preserves their other fields', async () => {
        // ARRANGE
        const { app, scope, destinationScope, destination, file } = integrationFixture();
        const { filesRepository, fileMapper } = app.diContainer.cradle;
        const deletedFile = await filesRepository.insert(
            scope,
            createFile({
                id: randomUUID(),
                objectId: randomUUID(),
                applicationId: scope.applicationId.value,
                workspaceId: scope.workspaceId.value,
                name: 'deleted-file',
                status: FILE_STATUS.DELETED,
                deletedAt: new Date('2026-11-11T10:00:00.000Z'),
                retentionUntil: new Date('2026-11-18T10:00:00.000Z'),
            })
        );
        const existing = await filesRepository.insert(
            destinationScope,
            createFile({
                id: randomUUID(),
                objectId: randomUUID(),
                applicationId: scope.applicationId.value,
                workspaceId: destination.id.value,
                name: 'existing-file',
            })
        );
        await filesRepository.updateWorkspaceBatch(
            { ...scope, applicationId: ApplicationId.from(randomUUID()) },
            destination.id
        );
        expect(await filesRepository.findById(scope, file.id)).toEqual(file);

        // ACT
        const startedAt = Date.now();
        await filesRepository.updateWorkspaceBatch(scope, destination.id);
        const moved = await filesRepository.findById(destinationScope, file.id);
        if (!moved) throw new Error('Missing moved file');
        const updatedAt = moved.updatedAt;

        // ASSERT
        expect(updatedAt.getTime()).toBeGreaterThanOrEqual(startedAt);
        expect(updatedAt.getTime()).toBeLessThanOrEqual(Date.now());
        for (const original of [file, deletedFile]) {
            const expected = fileMapper.toDomain({
                ...fileMapper.toPersistence(original),
                workspaceId: destination.id.value,
                updatedAt,
            });
            expect(await filesRepository.findById(scope, original.id)).toBeNull();
            expect(await filesRepository.findById(destinationScope, original.id)).toEqual(expected);
        }
        expect(await filesRepository.findById(destinationScope, existing.id)).toEqual(existing);
    });

    test('rolls back a batch move with its transaction', async () => {
        // ARRANGE
        const { app, scope, destination, file, destinationScope } = integrationFixture();
        const { dbTransaction, filesRepository } = app.diContainer.cradle;

        // ACT
        await dbTransaction.execute(async ({ filesRepository: transactionalFiles }) => {
            await transactionalFiles.updateWorkspaceBatch(scope, destination.id);
            expect(await transactionalFiles.findById(scope, file.id)).toBeNull();
            expect(await transactionalFiles.findById(destinationScope, file.id)).toMatchObject({
                workspaceId: destination.id,
            });
            expect(await filesRepository.findById(scope, file.id)).toEqual(file);
            return failure('rollback');
        });

        // ASSERT
        expect(await filesRepository.findById(scope, file.id)).toEqual(file);
        expect(await filesRepository.findById(destinationScope, file.id)).toBeNull();
    });

    test('reports a name conflict and leaves the entire batch in place', async () => {
        // ARRANGE
        const { app, scope, destinationScope, destination, file } = integrationFixture();
        const { dbTransaction, filesRepository } = app.diContainer.cradle;
        const other = await filesRepository.insert(
            scope,
            createFile({
                id: randomUUID(),
                objectId: randomUUID(),
                applicationId: scope.applicationId.value,
                workspaceId: scope.workspaceId.value,
                name: 'other-file',
            })
        );
        const conflictingFile = await filesRepository.insert(
            destinationScope,
            createFile({
                id: randomUUID(),
                objectId: randomUUID(),
                applicationId: scope.applicationId.value,
                workspaceId: destination.id.value,
                namespace: file.namespace.value,
                name: file.name.value,
            })
        );

        // ACT
        await dbTransaction.execute(async ({ filesRepository: transactionalFiles }) => {
            await expect(
                transactionalFiles.updateWorkspaceBatch(scope, destination.id)
            ).rejects.toBeInstanceOf(FileNameAlreadyExistsError);

            expect(await transactionalFiles.findById(scope, file.id)).toEqual(file);
            expect(await transactionalFiles.findById(scope, other.id)).toEqual(other);
            return failure('rollback');
        });

        // ASSERT
        expect(await filesRepository.findById(scope, file.id)).toEqual(file);
        expect(await filesRepository.findById(scope, other.id)).toEqual(other);
        expect(await filesRepository.findById(destinationScope, conflictingFile.id)).toEqual(
            conflictingFile
        );
    });

    test('rejects a file whose application differs from the authorized scope', async () => {
        // ARRANGE
        const { app, file, scope } = integrationFixture();
        const { filesRepository, fileMapper } = app.diContainer.cradle;
        const changed = fileMapper.toDomain({
            ...fileMapper.toPersistence(file),
            applicationId: randomUUID(),
            updatedAt: new Date('2026-11-12T10:00:00.000Z'),
        });

        // ACT
        const actual = filesRepository.updateWorkspace(scope, changed);

        // ASSERT
        await expect(actual).rejects.toEqual(
            new DomainError('File belongs to a different application')
        );
        expect(await filesRepository.findById(scope, file.id)).toEqual(file);
    });

    test('reports the missing destination workspace and leaves the file in its source workspace', async () => {
        // ARRANGE
        const { app, file, scope } = integrationFixture();
        const { filesRepository, fileMapper } = app.diContainer.cradle;
        const workspaceId = randomUUID();
        const changed = fileMapper.toDomain({ ...fileMapper.toPersistence(file), workspaceId });

        // ACT
        const actual = filesRepository.updateWorkspace(scope, changed);

        // ASSERT
        await expect(actual).rejects.toEqual(new EntityNotFoundError('Workspace', workspaceId));
        expect(await filesRepository.findById(scope, file.id)).toEqual(file);
    });

    test('propagates a PostgreSQL error when a workspace update uses a read-only transaction', async () => {
        // ARRANGE
        const { app, file, destination, scope } = integrationFixture();
        const { dbTransaction, filesRepository, fileMapper } = app.diContainer.cradle;
        const changed = fileMapper.toDomain({
            ...fileMapper.toPersistence(file),
            workspaceId: destination.id.value,
        });

        // ACT
        const actual = dbTransaction.execute(
            async ({ dbInstance, dbTransactionContext, filesRepository }) => {
                if (!dbTransactionContext) throw new Error('Expected a transaction context');
                await dbInstance.query('SET TRANSACTION READ ONLY', {
                    transaction: dbTransactionContext.transaction,
                });
                return success(await filesRepository.updateWorkspace(scope, changed));
            }
        );

        // ASSERT
        await expect(actual).rejects.toMatchObject({ parent: { code: '25006' } });
        expect(await filesRepository.findById(scope, file.id)).toEqual(file);
    });

    test.each(['id', 'applicationId', 'workspaceId'] as const)(
        'reports a missing file when no stored row matches the supplied %s',
        async (field) => {
            // ARRANGE
            const { app, file, scope } = integrationFixture();
            const { filesRepository, fileMapper } = app.diContainer.cradle;
            const changed = fileMapper.toDomain({
                ...fileMapper.toPersistence(file),
                [field]: randomUUID(),
                updatedAt: new Date('2026-11-12T10:00:00.000Z'),
            });
            const changedScope = {
                applicationId: changed.applicationId,
                workspaceId: changed.workspaceId,
            };

            // ACT
            const actual = filesRepository.updateWorkspace(changedScope, changed);

            // ASSERT
            await expect(actual).rejects.toEqual(new EntityNotFoundError('File', changed.id.value));
            expect(await filesRepository.findById(scope, file.id)).toEqual(file);
        }
    );

    test.each(['commit', 'rollback'] as const)(
        'keeps changes inside the transaction until %s',
        async (outcome) => {
            // ARRANGE
            const { app, file, destinationScope, scope, destination } = integrationFixture();
            const { filesRepository, fileMapper, dbTransaction } = app.diContainer.cradle;
            const changed = fileMapper.toDomain({
                ...fileMapper.toPersistence(file),
                workspaceId: destinationScope.workspaceId.value,
                updatedAt: new Date('2026-11-12T10:00:00.000Z'),
            });

            // ACT
            const result = await dbTransaction.execute(async (dependencies) => {
                const updated = await dependencies.filesRepository.updateWorkspace(scope, changed);
                expect(updated.workspace).toEqual(destination);
                expect(fileMapper.toPersistence(updated)).toEqual(
                    fileMapper.toPersistence(changed)
                );
                expect(await dependencies.filesRepository.findById(scope, file.id)).toBeNull();
                expect(
                    await dependencies.filesRepository.findById(destinationScope, file.id)
                ).toEqual(changed);
                expect(await filesRepository.findById(scope, file.id)).toEqual(file);
                expect(await filesRepository.findById(destinationScope, file.id)).toBeNull();
                return outcome === 'commit' ? success(changed) : failure('rollback');
            });

            // ASSERT
            expect(result).toEqual(outcome === 'commit' ? success(changed) : failure('rollback'));
            expect(await filesRepository.findById(scope, file.id)).toEqual(
                outcome === 'commit' ? null : file
            );
            expect(await filesRepository.findById(destinationScope, file.id)).toEqual(
                outcome === 'commit' ? changed : null
            );
        }
    );
});
