import { describe, expect, test } from 'vitest';

import { createWorkspaceRecord } from '../../../../test/helpers/factories/workspace.helper.ts';
import { toWorkspaceDTO } from '../../../application/dtos/workspace/workspace.dto.ts';
import { Id as ApplicationId } from '../../../domain/value-objects/application/id.vo.ts';
import { Id } from '../../../domain/value-objects/workspace/id.vo.ts';
import { Name } from '../../../domain/value-objects/workspace/name.vo.ts';
import { Slug } from '../../../domain/value-objects/workspace/slug.vo.ts';
import { createWorkspaceMapper } from './workspace.mapper.ts';

describe('workspace mapper', () => {
    const mapper = createWorkspaceMapper(toWorkspaceDTO);

    test('round trips validated records and projects JSON-safe DTOs', () => {
        // ARRANGE
        const record = createWorkspaceRecord();
        const { applicationId, ...dtoFields } = record;
        const workspace = mapper.toDomain(record);
        // ACT
        const persisted = mapper.toPersistence(workspace);
        // ASSERT
        expect(workspace).toMatchObject({
            applicationId: {
                value: applicationId,
            },
            id: expect.any(Id),
            name: expect.any(Name),
            slug: expect.any(Slug),
        });
        expect(workspace.applicationId).toBeInstanceOf(ApplicationId);

        expect(persisted).toEqual(record);
        expect(workspace.createdAt).not.toBe(record.createdAt);
        expect(persisted.updatedAt).not.toBe(workspace.updatedAt);
        const serialized = JSON.stringify(mapper.toDTO(workspace));
        expect(JSON.parse(serialized)).toEqual({
            ...dtoFields,
            createdAt: record.createdAt.toISOString(),
            updatedAt: record.updatedAt.toISOString(),
        });
    });

    test.each([
        { title: '' },
        { description: 'x'.repeat(1025) },
        { name: 'Invalid Name' },
        { slug: 'invalid--slug' },
        { applicationId: 'invalid' },
        { createdAt: new Date('invalid') },
    ])('rejects invalid persisted data: %s', (invalid) => {
        // ARRANGE
        // ACT
        const act = mapper.toDomain.bind(mapper, createWorkspaceRecord(invalid));

        // ASSERT
        expect(act).toThrow();
    });
});
