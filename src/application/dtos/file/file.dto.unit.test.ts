import { describe, expect, test } from 'vitest';

import { createFile } from '../../../../test/helpers/factories/file.helper.ts';
import { createWorkspace } from '../../../../test/helpers/factories/workspace.helper.ts';
import { FileDTOSchema } from '../../../domain/schemas/file/file.schema.ts';
import { toFileDTO } from './file.dto.ts';

describe('toFileDTO', () => {
    test('returns the file ID, metadata, exact bigints, and Date-valued timestamps', () => {
        // ARRANGE
        const file = createFile();
        // ACT
        const actual = toFileDTO(file);

        // ASSERT
        expect(actual).toEqual({
            id: file.id.value,
            name: 'example-file',
            namespace: 'documents',
            mimeType: 'application/pdf',
            extension: 'pdf',
            metadata: { tags: ['one', 2], nested: { active: true } },
            sizeBytes: '9007199254740993',
            status: 'READY',
            rowVersion: '9007199254740995',
            createdAt: new Date('2026-11-10T10:00:00.000Z'),
            updatedAt: new Date('2026-11-11T10:00:00.000Z'),
            deletedAt: null,
            retentionUntil: null,
            purgedAt: null,
            workspace: null,
            contentPaths: { v1: { full: null, workspace: null } },
        });
    });

    test('projects the loaded workspace into the file DTO', () => {
        // ARRANGE
        const workspace = createWorkspace();
        const file = createFile({ workspace });
        // ACT
        const actual = toFileDTO(file).workspace;

        // ASSERT
        expect(actual).toEqual({
            id: workspace.id.value,
            title: workspace.title.value,
            description: workspace.description.value,
            name: workspace.name.value,
            slug: workspace.slug.value,
            createdAt: workspace.createdAt.toISOString(),
            updatedAt: workspace.updatedAt.toISOString(),
        });
    });

    test('builds versioned download paths and encodes the namespace as a single segment', () => {
        // ARRANGE
        const workspace = createWorkspace();
        const file = createFile({ workspace, namespace: 'reports/Q1 ?#%' });

        // ACT
        const actual = toFileDTO(file).contentPaths;

        // ASSERT
        expect(actual).toEqual({
            v1: {
                full: '/v1/files/my-workspace/reports%2FQ1%20%3F%23%25/example-file.pdf',
                workspace: null,
            },
        });
    });

    test.each(['.', '..'])('omits a namespaced URL for the dot segment %s', (namespace) => {
        // ARRANGE
        const file = createFile({ workspace: createWorkspace(), namespace });

        // ACT
        const actual = toFileDTO(file).contentPaths;

        // ASSERT
        expect(actual).toEqual({
            v1: { full: null, workspace: null },
        });
    });

    test.each([
        { name: 'a'.repeat(301) },
        { namespace: '界'.repeat(34) },
        { namespace: '\uD800' },
        { workspace: createWorkspace({ slug: 'x'.repeat(301) }) },
        { status: 'pending' as const },
    ])('omits unusable paths without rejecting the stored file %o', (overrides) => {
        // ARRANGE
        const file = createFile({ workspace: createWorkspace(), ...overrides });

        // ACT
        const actual = toFileDTO(file);

        // ASSERT
        expect(actual.id).toBe(file.id.value);
        expect(actual.contentPaths).toEqual({ v1: { full: null, workspace: null } });
    });

    test('validates version keys and a single URL for each route', () => {
        // ARRANGE
        const schema = FileDTOSchema.shape.contentPaths;
        const full = '/v1/files/my-workspace/documents/example-file.pdf';
        const workspace = '/v1/files/my-workspace/example-file.pdf';

        // ACT
        const actual = schema.safeParse({ v1: { full, workspace } }).success;

        // ASSERT
        expect(actual).toBe(true);
        expect(schema.safeParse({ v1: { full: [full], workspace } }).success).toBe(false);
        expect(schema.safeParse({ v1: { full, workspace: [workspace] } }).success).toBe(false);
        expect(schema.safeParse({ v2: { full, workspace } }).success).toBe(false);
        expect(schema.safeParse({ v1: { full: workspace, workspace: full } }).success).toBe(false);
        expect(
            schema.safeParse({
                v1: { full, workspace: '/v2/files/my-workspace/example-file.pdf' },
            }).success
        ).toBe(false);
    });

    test('serializes lifecycle timestamps when present', () => {
        // ARRANGE
        const date = new Date('2026-12-01T00:00:00.000Z');
        // ACT
        const actual = toFileDTO(
            createFile({ deletedAt: date, retentionUntil: date, purgedAt: date })
        );

        // ASSERT
        expect(actual).toMatchObject({
            deletedAt: date,
            retentionUntil: date,
            purgedAt: date,
        });
    });

    test('excludes internal file fields from the DTO schema', () => {
        // ARRANGE
        const file = createFile();
        const internalFields = {
            applicationId: file.applicationId.value,
            workspaceId: file.workspaceId.value,
            objectId: file.objectId.value,
            checksum: file.checksum.value,
            searchTerm: file.searchTerm.value,
        };
        // ACT
        const parsed = FileDTOSchema.parse({ ...toFileDTO(file), ...internalFields });
        // ASSERT
        expect(parsed).toStrictEqual(toFileDTO(file));
        expect(
            Object.keys(FileDTOSchema.shape).filter((field) => Object.hasOwn(internalFields, field))
        ).toEqual([]);
    });

    test.each(['createdAt', 'updatedAt', 'deletedAt', 'retentionUntil', 'purgedAt'] as const)(
        'rejects an ISO string for %s',
        (field) => {
            // ARRANGE
            // ACT
            const actual = FileDTOSchema.shape[field].safeParse('2026-11-10T10:00:00.000Z').success;

            // ASSERT
            expect(actual).toBe(false);
        }
    );

    test.each(['createdAt', 'updatedAt', 'deletedAt', 'retentionUntil', 'purgedAt'] as const)(
        'accepts a Date for %s',
        (field) => {
            // ARRANGE
            // ACT
            const actual = FileDTOSchema.shape[field].safeParse(
                new Date('2026-11-10T10:00:00.000Z')
            ).success;

            // ASSERT
            expect(actual).toBe(true);
        }
    );

    test.each(['createdAt', 'updatedAt'] as const)('requires a timestamp for %s', (field) => {
        // ARRANGE
        // ACT
        const actual = FileDTOSchema.shape[field].safeParse(null).success;

        // ASSERT
        expect(actual).toBe(false);
    });

    test.each([0, Number.NaN, Number.POSITIVE_INFINITY, 1.5])(
        'rejects numeric values for Date timestamps: %s',
        (value) => {
            // ARRANGE
            // ACT
            const actual = FileDTOSchema.shape.createdAt.safeParse(value).success;

            // ASSERT
            expect(actual).toBe(false);
        }
    );

    test('preserves optional timestamps at the Unix epoch', () => {
        // ARRANGE
        const epoch = new Date(0);
        // ACT
        const actual = toFileDTO(
            createFile({ deletedAt: epoch, retentionUntil: epoch, purgedAt: epoch })
        );

        // ASSERT
        expect(actual).toMatchObject({
            deletedAt: epoch,
            retentionUntil: epoch,
            purgedAt: epoch,
        });
    });
});
