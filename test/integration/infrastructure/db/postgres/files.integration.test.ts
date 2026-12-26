import { randomUUID } from 'node:crypto';

import { literal } from 'sequelize';
import { describe, expect, test } from 'vitest';

import { EntityNotFoundError } from '../../../../../src/domain/errors/domain.error.ts';
import { failure } from '../../../../../src/domain/shared/result.shared.ts';
import { FILE_STATUS } from '../../../../../src/domain/types/file/status.type.ts';
import { Extension } from '../../../../../src/domain/value-objects/file/extension.vo.ts';
import { MimeType } from '../../../../../src/domain/value-objects/file/mime-type.vo.ts';
import { Status } from '../../../../../src/domain/value-objects/file/status.vo.ts';
import {
    down as undoFilesMigration,
    up as migrateFiles,
} from '../../../../../src/infrastructure/db/migrations/0004-files.ts';
import {
    DEMO_FILE_WORKSPACE,
    DEMO_FILES,
} from '../../../../../src/infrastructure/db/seed-data/files.seed-data.ts';
import { up as seedApplications } from '../../../../../src/infrastructure/db/seeders/20261107215724-demo-applications.ts';
import {
    down as undoFilesSeed,
    up as seedFiles,
} from '../../../../../src/infrastructure/db/seeders/20261109120000-demo-files.ts';
import { createIntegrationApp } from '../../../../helpers/database/integration-app.helper.ts';
import { createApplication } from '../../../../helpers/factories/application.helper.ts';
import { createFile } from '../../../../helpers/factories/file.helper.ts';
import { createWorkspace } from '../../../../helpers/factories/workspace.helper.ts';

describe('file persistence', () => {
    test('preserves exact data, tenant and workspace scope, integrity, and transactions', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context);
        const {
            applicationsRepository,
            workspacesRepository,
            filesRepository,
            fileModel,
            fileMapper,
            dbTransaction,
        } = app.diContainer.cradle;
        const owner = await applicationsRepository.insert(createApplication());
        const other = await applicationsRepository.insert(createApplication({ id: randomUUID() }));
        const workspace = await workspacesRepository.insert(
            owner.id,
            createWorkspace({ applicationId: owner.id.value })
        );
        const otherWorkspace = await workspacesRepository.insert(
            other.id,
            createWorkspace({ id: randomUUID(), applicationId: other.id.value })
        );
        const siblingWorkspace = await workspacesRepository.insert(
            owner.id,
            createWorkspace({
                id: randomUUID(),
                applicationId: owner.id.value,
                name: 'sibling',
                slug: 'sibling',
            })
        );
        const scope = { applicationId: owner.id, workspaceId: workspace.id };
        const foreignScope = { applicationId: other.id, workspaceId: otherWorkspace.id };
        const siblingScope = { applicationId: owner.id, workspaceId: siblingWorkspace.id };
        const file = createFile({ applicationId: owner.id.value, workspaceId: workspace.id.value });
        const siblingFile = createFile({
            id: randomUUID(),
            objectId: randomUUID(),
            applicationId: owner.id.value,
            workspaceId: siblingWorkspace.id.value,
        });
        const foreignFile = createFile({
            id: randomUUID(),
            objectId: randomUUID(),
            applicationId: other.id.value,
            workspaceId: otherWorkspace.id.value,
        });
        // ACT
        const actual = await filesRepository.insert(scope, file);

        // ASSERT
        expect(actual).toEqual(file);
        await filesRepository.insert(siblingScope, siblingFile);
        await filesRepository.insert(foreignScope, foreignFile);
        expect(await filesRepository.findById(scope, file.id)).toEqual(file);

        const listScope = { applicationId: owner.id };
        const expectedFile = expect.objectContaining({ id: file.id, workspace });
        const ownerFiles = await filesRepository.getAll(listScope);
        expect(ownerFiles.data).toEqual(
            expect.arrayContaining([
                expectedFile,
                expect.objectContaining({ id: siblingFile.id, workspace: siblingWorkspace }),
            ])
        );
        expect(ownerFiles.pagination.totalRecords).toBe(2);
        const workspaceFiles = await filesRepository.getAll(listScope, undefined, {
            workspaceId: workspace.id,
        });
        expect(workspaceFiles.data).toEqual([expectedFile]);
        expect(workspaceFiles.pagination.totalRecords).toBe(1);
        const foreignWorkspaceFiles = await filesRepository.getAll(listScope, undefined, {
            workspaceId: otherWorkspace.id,
        });
        expect(foreignWorkspaceFiles.data).toEqual([]);

        const matchingFilters = {
            q: ' PLE-FILE DOCUMENTS ',
            workspaceId: workspace.id,
            mimeType: file.mimeType,
            extension: file.extension,
            status: file.status,
        };
        const matchingFiles = await filesRepository.getAll(listScope, undefined, matchingFilters);
        expect(matchingFiles.data).toEqual([expectedFile]);
        expect(matchingFiles.pagination.totalRecords).toBe(1);

        for (const nonMatchingFilter of [
            { q: 'example%file' },
            { q: 'example_file' },
            { q: String.raw`example\-file` },
            { mimeType: MimeType.from('text/plain') },
            { extension: Extension.from('txt') },
            { status: Status.from(FILE_STATUS.DELETED) },
        ]) {
            const filters = { ...matchingFilters, ...nonMatchingFilter };
            const page = await filesRepository.getAll(listScope, undefined, filters);
            expect(page.data, JSON.stringify(nonMatchingFilter)).toEqual([]);
            expect(page.pagination.totalRecords).toBe(0);
        }

        expect(await filesRepository.findById(foreignScope, file.id)).toBeNull();
        expect(await filesRepository.findById(siblingScope, file.id)).toBeNull();
        await expect(filesRepository.delete(foreignScope, file.id)).rejects.toBeInstanceOf(
            EntityNotFoundError
        );
        await expect(filesRepository.delete(siblingScope, file.id)).rejects.toBeInstanceOf(
            EntityNotFoundError
        );
        const renamed = createFile({
            id: file.id.value,
            objectId: file.objectId.value,
            applicationId: owner.id.value,
            workspaceId: workspace.id.value,
            name: 'renamed-file',
        });
        const updated = await filesRepository.update(scope, renamed);
        const stored = await filesRepository.findById(scope, file.id);
        expect(updated.workspace).toEqual(workspace);
        expect(updated.sizeBytes.value).toBe(9_007_199_254_740_993n);
        expect(stored?.rowVersion.value).toBe(9_007_199_254_740_995n);
        expect(stored?.searchTerm.value).toBe('renamed-file documents application/pdf pdf');

        const record = fileMapper.toPersistence(updated);
        const changedIdentity = fileMapper.toDomain({
            ...record,
            objectId: randomUUID(),
            createdAt: new Date('2020-01-01T00:00:00.000Z'),
        });
        const preserved = await filesRepository.update(scope, changedIdentity);
        expect(preserved.objectId.value).toBe(file.objectId.value);
        expect(preserved.createdAt).toEqual(file.createdAt);
        await expect(
            fileModel.create({
                ...record,
                id: randomUUID(),
                objectId: randomUUID(),
                workspaceId: otherWorkspace.id.value,
            })
        ).rejects.toThrow();
        await expect(fileModel.create({ ...record, id: randomUUID() })).rejects.toThrow();
        await expect(
            fileModel.update({ sizeBytes: '-1' }, { where: { id: file.id.value } })
        ).rejects.toThrow();
        await expect(
            fileModel.update({ rowVersion: '1.5' }, { where: { id: file.id.value } })
        ).rejects.toThrow();
        await expect(
            fileModel.update(
                { sizeBytes: literal("'Infinity'::numeric") },
                { where: { id: file.id.value } }
            )
        ).rejects.toThrow();
        await expect(
            fileModel.update({ metadata: literal("'[]'::jsonb") }, { where: { id: file.id.value } })
        ).rejects.toThrow();
        await expect(workspacesRepository.delete(owner.id, workspace.id)).rejects.toThrow();

        const transient = createFile({
            id: randomUUID(),
            objectId: randomUUID(),
            applicationId: owner.id.value,
            workspaceId: workspace.id.value,
        });
        await dbTransaction.execute(async (dependencies) => {
            await dependencies.filesRepository.insert(scope, transient);
            expect(await dependencies.filesRepository.findById(scope, transient.id)).toEqual(
                transient
            );
            return failure('rollback');
        });
        expect(await filesRepository.findById(scope, transient.id)).toBeNull();
        await filesRepository.delete(scope, file.id);
        expect(await filesRepository.findById(scope, file.id)).toMatchObject({
            id: file.id,
            objectId: file.objectId,
            status: { value: FILE_STATUS.DELETED },
            deletedAt: expect.any(Date),
        });
    });

    test('seeds and removes demo records and reverses the file migration', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context, { throughMigration: '0004-files.ts' });
        const queryInterface = app.diContainer.cradle.dbInstance.getQueryInterface();
        await seedApplications(queryInterface);
        // ACT
        await seedFiles(queryInterface);
        const file = await app.diContainer.cradle.fileModel.findByPk(DEMO_FILES[0].id);
        // ASSERT
        expect(file?.get('workspaceId')).toBe(DEMO_FILE_WORKSPACE.id);
        expect(file?.get('metadata')).toEqual({ example: true });
        expect(file?.get('searchTerm')).toBe('demo-file demo text/plain txt');
        await undoFilesSeed(queryInterface);
        expect(await app.diContainer.cradle.fileModel.findByPk(DEMO_FILES[0].id)).toBeNull();
        expect(
            await app.diContainer.cradle.workspaceModel.findByPk(DEMO_FILE_WORKSPACE.id)
        ).toBeNull();
        await undoFilesMigration(queryInterface);
        await expect(queryInterface.describeTable('files')).rejects.toThrow();
        await migrateFiles(queryInterface);
        expect(await app.diContainer.cradle.fileModel.count()).toBe(0);
    });
});
