import { describe, expect, test } from 'vitest';

import { createWorkspace } from '../../../../test/helpers/factories/workspace.helper.ts';
import { WorkspaceDTOSchema } from '../../../domain/schemas/workspace/workspace.schema.ts';
import { toWorkspaceDTO } from './workspace.dto.ts';

describe('toWorkspaceDTO', () => {
    test('projects workspace fields and serializes timestamps as UTC strings', () => {
        // ARRANGE
        const workspace = createWorkspace({
            title: 'Café documents',
            description: 'Shared files and notes',
            name: 'cafe-documents',
            slug: 'cafe-documents-42',
            createdAt: new Date('2026-11-07T12:30:00+02:00'),
            updatedAt: new Date('2026-11-08T05:15:30-05:00'),
        });
        const dto = toWorkspaceDTO(workspace);
        const serialized = JSON.stringify(dto);

        // ACT
        const actual = JSON.parse(serialized);

        // ASSERT
        expect(actual).toEqual({
            id: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88',
            title: 'Café documents',
            description: 'Shared files and notes',
            name: 'cafe-documents',
            slug: 'cafe-documents-42',
            createdAt: '2026-11-07T10:30:00.000Z',
            updatedAt: '2026-11-08T10:15:30.000Z',
        });
        expect(WorkspaceDTOSchema.safeParse(dto).success).toBe(true);
    });

    test.each(['createdAt', 'updatedAt'] as const)('rejects an invalid %s timestamp', (field) => {
        // ARRANGE
        const workspace = createWorkspace({ [field]: new Date('invalid') });

        // ACT
        const act = toWorkspaceDTO.bind(undefined, workspace);

        // ASSERT
        expect(act).toThrow(RangeError);
    });
});
