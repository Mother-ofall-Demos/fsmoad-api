import { literal } from 'sequelize';
import { describe, expect, test } from 'vitest';

import { EntityNotFoundError } from '../../../../../src/domain/errors/domain.error.ts';
import {
    WorkspaceAlreadyExistsError,
    WorkspaceNameAlreadyExistsError,
    WorkspaceSlugAlreadyExistsError,
} from '../../../../../src/domain/errors/workspace.errors.ts';
import { failure } from '../../../../../src/domain/shared/result.shared.ts';
import { Id as ApplicationId } from '../../../../../src/domain/value-objects/application/id.vo.ts';
import { WORKSPACE_CONSTRAINTS } from '../../../../../src/infrastructure/db/constraints/workspace.constraints.ts';
import {
    down as undoWorkspaceMigration,
    up as migrateWorkspace,
} from '../../../../../src/infrastructure/db/migrations/0003-workspaces.ts';
import {
    down as undoFilesMigration,
    up as migrateFiles,
} from '../../../../../src/infrastructure/db/migrations/0004-files.ts';
import { createIntegrationApp } from '../../../../helpers/database/integration-app.helper.ts';
import { createApplication } from '../../../../helpers/factories/application.helper.ts';
import { createWorkspace } from '../../../../helpers/factories/workspace.helper.ts';
import { createScopedWorkspaceRepository } from '../../../../helpers/fixtures/integration/scoped-workspace-repository.helper.ts';

describe('workspace persistence', () => {
    test('generic scoped reads, updates, and deletes preserve overlapping and expression filters', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context);
        const { applicationsRepository, workspacesRepository } = app.diContainer.cradle;
        const application = await applicationsRepository.insert(createApplication());
        const allowed = createWorkspace({ applicationId: application.id.value, name: 'allowed' });
        const other = createWorkspace({
            id: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc91',
            applicationId: application.id.value,
            name: 'other',
            slug: 'other',
        });
        await workspacesRepository.insert(application.id, allowed);
        await workspacesRepository.insert(application.id, other);

        const repository = createScopedWorkspaceRepository(app.diContainer.cradle);

        // ACT
        for (const scope of [{ id: allowed.id.value }, literal('"name" = \'allowed\'')]) {
            // ASSERT
            expect(await repository.findById(scope, allowed.id)).toEqual(allowed);
            expect(await repository.findById(scope, other.id)).toBeNull();
            await expect(repository.update(scope, other)).rejects.toBeInstanceOf(
                EntityNotFoundError
            );
            await expect(repository.delete(scope, other.id)).rejects.toBeInstanceOf(
                EntityNotFoundError
            );
            expect(await workspacesRepository.findById(application.id, other.id)).toEqual(other);
        }
    });

    test('migrates, enforces tenant scope and database constraints, and participates in transactions', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context, { throughMigration: '0004-files.ts' });
        const { applicationsRepository, workspacesRepository, workspaceModel, dbTransaction } =
            app.diContainer.cradle;
        const application = createApplication({ id: 'a6ad246a-b689-423f-a2f4-fb0f70c67ab9' });
        const other = createApplication({ id: 'a6ad246a-b689-423f-a2f4-fb0f70c67aba' });
        await applicationsRepository.insert(application);
        await applicationsRepository.insert(other);

        const workspace = createWorkspace();
        // ACT
        const inserted = await workspacesRepository.insert(application.id, workspace);
        // ASSERT
        expect(inserted.createdAt).toEqual(workspace.createdAt);
        expect(inserted.updatedAt).toEqual(workspace.updatedAt);
        const ownerPage = await workspacesRepository.getAll(application.id);
        const otherPage = await workspacesRepository.getAll(other.id);
        expect(ownerPage.data).toEqual([workspace]);
        expect(otherPage.data).toEqual([]);
        expect(await workspacesRepository.findById(other.id, workspace.id)).toBeNull();
        await expect(workspacesRepository.delete(other.id, workspace.id)).rejects.toBeInstanceOf(
            EntityNotFoundError
        );
        await expect(workspacesRepository.insert(application.id, workspace)).rejects.toBeInstanceOf(
            WorkspaceAlreadyExistsError
        );

        const otherWorkspace = createWorkspace({
            id: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc91',
            applicationId: other.id.value,
            name: 'other-workspace',
            slug: 'other-workspace',
        });
        await workspacesRepository.insert(other.id, otherWorkspace);
        const sameNameAndSlugInOtherApplication = createWorkspace({
            id: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc93',
            applicationId: other.id.value,
            name: workspace.name.value,
            slug: workspace.slug.value,
        });
        expect(
            await workspacesRepository.insert(other.id, sameNameAndSlugInOtherApplication)
        ).toEqual(sameNameAndSlugInOtherApplication);
        expect(await workspacesRepository.getBySlug(application.id, workspace.slug)).toEqual(
            workspace
        );
        expect(await workspacesRepository.getBySlug(other.id, workspace.slug)).toEqual(
            sameNameAndSlugInOtherApplication
        );
        expect(
            await workspacesRepository.getBySlug(application.id, otherWorkspace.slug)
        ).toBeNull();
        for (const [field, ErrorType] of [
            ['name', WorkspaceNameAlreadyExistsError],
            ['slug', WorkspaceSlugAlreadyExistsError],
        ] as const) {
            const duplicate = createWorkspace({
                id: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc92',
                applicationId: other.id.value,
                name: 'new-name',
                slug: 'new-slug',
                [field]: workspace[field].value,
            });
            await expect(workspacesRepository.insert(other.id, duplicate)).rejects.toBeInstanceOf(
                ErrorType
            );
            const conflictingUpdate = createWorkspace({
                id: otherWorkspace.id.value,
                applicationId: other.id.value,
                name: otherWorkspace.name.value,
                slug: otherWorkspace.slug.value,
                [field]: workspace[field].value,
            });
            await expect(
                workspacesRepository.update(other.id, conflictingUpdate)
            ).rejects.toBeInstanceOf(ErrorType);
        }

        const updated = createWorkspace({
            title: 'Updated',
            updatedAt: new Date('2026-11-09T00:00:00Z'),
        });
        const saved = await workspacesRepository.update(application.id, updated);
        const found = await workspacesRepository.findById(application.id, workspace.id);
        expect(saved.title.value).toBe('Updated');
        expect(found?.createdAt).toEqual(workspace.createdAt);
        await expect(
            workspaceModel.update({ name: 'Invalid Name' }, { where: { id: workspace.id.value } })
        ).rejects.toThrow();
        await expect(
            workspaceModel.update({ description: '' }, { where: { id: workspace.id.value } })
        ).rejects.toThrow();
        const missingId = ApplicationId.from('a6ad246a-b689-423f-a2f4-fb0f70c67abb');
        const orphan = createWorkspace({
            id: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc89',
            applicationId: missingId.value,
            name: 'orphan',
            slug: 'orphan',
        });
        await expect(workspacesRepository.insert(missingId, orphan)).rejects.toBeInstanceOf(
            EntityNotFoundError
        );

        const rolledBack = createWorkspace({
            id: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc90',
            name: 'rollback',
            slug: 'rollback',
        });
        await dbTransaction.execute(async (scope) => {
            await scope.workspacesRepository.insert(application.id, rolledBack);
            expect(
                await scope.workspacesRepository.findById(application.id, rolledBack.id)
            ).not.toBeNull();
            expect(
                await scope.workspacesRepository.getBySlug(application.id, rolledBack.slug)
            ).toEqual(rolledBack);
            return failure('rollback');
        });
        expect(await workspacesRepository.findById(application.id, rolledBack.id)).toBeNull();
        expect(await workspacesRepository.getBySlug(application.id, rolledBack.slug)).toBeNull();
        await workspacesRepository.delete(application.id, workspace.id);
        expect(await workspacesRepository.findById(application.id, workspace.id)).toBeNull();

        const queryInterface = app.diContainer.cradle.dbInstance.getQueryInterface();
        await undoFilesMigration(queryInterface);
        await undoWorkspaceMigration(queryInterface);
        await expect(queryInterface.describeTable('workspaces')).rejects.toThrow();
        await migrateWorkspace(queryInterface);
        await migrateFiles(queryInterface);
        const indexes = (await queryInterface.showIndex('workspaces')) as {
            name: string;
            unique: boolean;
        }[];
        expect(indexes).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ name: WORKSPACE_CONSTRAINTS.NAME_UNIQUE, unique: true }),
                expect.objectContaining({ name: WORKSPACE_CONSTRAINTS.SLUG_UNIQUE, unique: true }),
            ])
        );
    });
});
