import { describe, expect, test } from 'vitest';

import type { CreateWorkspaceCommand } from '../../../../../src/application/use-cases/workspaces/create-workspace/create-workspace.command.ts';
import {
    WORKSPACE_NAME_ALREADY_EXISTS,
    WORKSPACE_SLUG_ALREADY_EXISTS,
} from '../../../../../src/application/use-cases/workspaces/create-workspace/create-workspace.result.ts';
import { failure } from '../../../../../src/domain/shared/result.shared.ts';
import { createIntegrationApp } from '../../../../helpers/database/integration-app.helper.ts';
import { createApplication } from '../../../../helpers/factories/application.helper.ts';

describe('create workspace handler persistence', () => {
    test('creates generated values, handles scoped conflicts, and retries concurrent inserts', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context);
        const {
            applicationsRepository,
            createWorkspaceHandler,
            workspacesRepository,
            dbTransaction,
        } = app.diContainer.cradle;
        const owner = await applicationsRepository.insert(createApplication());
        const other = await applicationsRepository.insert(
            createApplication({ id: '8b376e46-c2fc-4f75-a224-5e11f8cf0102' })
        );
        const command: CreateWorkspaceCommand = {
            workspaceData: {
                applicationId: owner.id.value,
                title: 'Café Documents',
                description: 'Documents',
                name: null,
                slug: null,
            },
            settings: { autoGenerateName: true, autoGenerateSlug: true },
        };
        // ACT
        const first = await createWorkspaceHandler.execute(command);
        // ASSERT
        expect(first).toMatchObject({
            ok: true,
            value: { name: 'cafe-documents', slug: 'cafe-documents' },
        });
        const otherResult = await createWorkspaceHandler.execute({
            ...command,
            workspaceData: { ...command.workspaceData, applicationId: other.id.value },
        });
        expect(otherResult).toMatchObject({
            ok: true,
            value: { name: 'cafe-documents', slug: 'cafe-documents' },
        });

        expect(
            await createWorkspaceHandler.execute({
                workspaceData: {
                    ...command.workspaceData,
                    name: 'cafe-documents',
                    slug: 'unique-slug',
                },
                settings: { autoGenerateName: false, autoGenerateSlug: true },
            })
        ).toEqual(failure(WORKSPACE_NAME_ALREADY_EXISTS));
        expect(
            await createWorkspaceHandler.execute({
                workspaceData: {
                    ...command.workspaceData,
                    name: 'unique-name',
                    slug: 'cafe-documents',
                },
                settings: { autoGenerateName: true, autoGenerateSlug: false },
            })
        ).toEqual(failure(WORKSPACE_SLUG_ALREADY_EXISTS));

        const results = await Promise.all([
            createWorkspaceHandler.execute(command),
            createWorkspaceHandler.execute(command),
        ]);
        const created = results.map((result) => {
            if (!result.ok) throw new Error(`Unexpected failure: ${result.reason}`);
            return result.value;
        });
        expect(created).toHaveLength(2);
        expect(new Set(created.map(({ name }) => name)).size).toBe(2);
        expect(new Set(created.map(({ slug }) => slug)).size).toBe(2);
        for (const workspace of created) {
            expect(workspace.name).toMatch(/^cafe-documents-\d{4}$/);
            expect(workspace.slug).toMatch(/^cafe-documents-\d{4}$/);
        }
        expect(await workspacesRepository.listAll(owner.id)).toHaveLength(3);
        expect(await workspacesRepository.listAll(other.id)).toHaveLength(1);
        const transactionResult = await dbTransaction.execute((scope) =>
            scope.createWorkspaceHandler.execute(command)
        );
        expect(transactionResult).toMatchObject({
            ok: true,
            value: { id: expect.any(String) },
        });
        expect(await workspacesRepository.listAll(owner.id)).toHaveLength(4);
    });
});
