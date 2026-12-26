import { describe, expect, test } from 'vitest';

import { createWorkspaceRecord } from '../../../../test/helpers/factories/workspace.helper.ts';
import { WorkspaceCreateSchema, WorkspaceDTOSchema, WorkspaceSchema } from './workspace.schema.ts';

describe('workspace schemas', () => {
    test('validates records, create data, and JSON date strings', () => {
        // ARRANGE
        const record = createWorkspaceRecord();
        const { applicationId, ...dtoFields } = record;
        // ACT
        const actual = WorkspaceSchema.parse(record);

        // ASSERT
        expect(actual).toEqual(record);
        expect(WorkspaceCreateSchema.parse(record)).toEqual({
            applicationId,
            title: record.title,
            description: record.description,
            name: record.name,
            slug: record.slug,
        });
        expect(
            WorkspaceDTOSchema.parse({
                ...record,
                createdAt: record.createdAt.toISOString(),
                updatedAt: record.updatedAt.toISOString(),
            })
        ).toEqual({
            ...dtoFields,
            createdAt: record.createdAt.toISOString(),
            updatedAt: record.updatedAt.toISOString(),
        });
        expect(WorkspaceDTOSchema.safeParse(record).success).toBe(false);
        expect(
            WorkspaceSchema.safeParse({ ...record, createdAt: record.createdAt.toISOString() })
                .success
        ).toBe(false);
        expect(WorkspaceCreateSchema.safeParse({ ...record, title: 'x'.repeat(256) }).success).toBe(
            false
        );
    });
});
