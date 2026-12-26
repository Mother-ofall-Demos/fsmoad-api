import { describe, expect, test } from 'vitest';

import { createFile } from '../../../../test/helpers/factories/file.helper.ts';
import {
    createWorkspace,
    createWorkspaceRecord,
} from '../../../../test/helpers/factories/workspace.helper.ts';
import { toFileDTO } from '../../../application/dtos/file/file.dto.ts';
import { toWorkspaceDTO } from '../../../application/dtos/workspace/workspace.dto.ts';
import { createFileMapper } from './file.mapper.ts';
import { createWorkspaceMapper } from './workspace.mapper.ts';

describe('file mapper', () => {
    const toDTO = toFileDTO;
    const mapper = createFileMapper(toDTO, createWorkspaceMapper(toWorkspaceDTO));

    test('round trips exact values between a file and a persistence record', () => {
        // ARRANGE
        const file = createFile();
        // ACT
        const record = mapper.toPersistence(file);
        // ASSERT
        expect(record).toMatchObject({
            sizeBytes: '9007199254740993',
            rowVersion: '9007199254740995',
            metadata: file.metadata.value,
            searchTerm: 'example-file documents application/pdf pdf',
        });

        expect(mapper.toDomain(record)).toEqual(file);
        expect(mapper.toDTO(file)).toEqual(toFileDTO(file));
    });

    test('round trips lifecycle timestamps and accepts bigint inputs', () => {
        // ARRANGE
        const date = new Date('2026-12-01T00:00:00.000Z');
        const file = createFile({ deletedAt: date, retentionUntil: date, purgedAt: date });
        const record = mapper.toPersistence(file);
        // ACT
        const actual = mapper.toDomain({
            ...record,
            sizeBytes: file.sizeBytes.value,
            rowVersion: file.rowVersion.value,
        });

        // ASSERT
        expect(actual).toEqual(file);
    });

    test('rejects invalid persistence records', () => {
        // ARRANGE
        const record = mapper.toPersistence(createFile());
        // ACT
        const act = mapper.toDomain.bind(mapper, { ...record, sizeBytes: '-1' });

        // ASSERT
        expect(act).toThrow();
        expect(() => mapper.toDomain({ ...record, objectId: 'invalid' })).toThrow();
        expect(() => mapper.toDomain({ ...record, searchTerm: '' })).toThrow();
    });

    test('maps the joined workspace and keeps it out of the persistence record', () => {
        // ARRANGE
        const file = createFile({ workspace: createWorkspace() });
        const record = mapper.toPersistence(file);
        const loaded = { ...record, workspace: createWorkspaceRecord() };

        // ACT
        const actual = mapper.toDomain(loaded);

        // ASSERT
        expect(actual).toEqual(file);
        expect(record).not.toHaveProperty('workspace');
    });

    test.each(['id', 'applicationId'] as const)(
        'rejects a joined workspace with a mismatched %s',
        (field) => {
            // ARRANGE
            const record = mapper.toPersistence(createFile());
            const workspace = createWorkspaceRecord({
                [field]: '018fe618-6036-7e30-832a-fc1f45d61d7d',
            });
            const loaded = { ...record, workspace };

            // ACT
            const act = mapper.toDomain.bind(mapper, loaded);

            // ASSERT
            expect(act).toThrow('File belongs to a different application or workspace');
        }
    );
});
