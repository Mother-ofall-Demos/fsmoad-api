import { describe, expect, test } from 'vitest';

import { createApplicationRecord } from '../../../../test/helpers/factories/application.helper.ts';
import { createFile } from '../../../../test/helpers/factories/file.helper.ts';
import { createResponseLogRecord } from '../../../../test/helpers/factories/response-log.helper.ts';
import { createWorkspaceRecord } from '../../../../test/helpers/factories/workspace.helper.ts';
import { toApplicationDTO } from '../../../application/dtos/application/application.dto.ts';
import { toResponseLogDTO } from '../../../application/dtos/auditing/response-log.dto.ts';
import { toFileDTO } from '../../../application/dtos/file/file.dto.ts';
import { toWorkspaceDTO } from '../../../application/dtos/workspace/workspace.dto.ts';
import { createApplicationMapper } from './application.mapper.ts';
import { createFileMapper } from './file.mapper.ts';
import { createResponseLogMapper } from './response-log.mapper.ts';
import { createWorkspaceMapper } from './workspace.mapper.ts';

describe('response log mapper', () => {
    const workspaceMapper = createWorkspaceMapper(toWorkspaceDTO);
    const fileMapper = createFileMapper(toFileDTO, workspaceMapper);
    const mapper = createResponseLogMapper(
        toResponseLogDTO,
        createApplicationMapper(toApplicationDTO),
        workspaceMapper,
        fileMapper
    );
    const record = createResponseLogRecord();
    const application = createApplicationRecord({ id: record.applicationId! });
    const workspace = createWorkspaceRecord({
        id: record.workspaceId!,
        applicationId: record.applicationId!,
    });
    const file = { ...fileMapper.toPersistence(createFile()), workspace };
    const loaded = { ...record, application, workspace, file };
    const otherId = '8b376e46-c2fc-4f75-a224-5e11f8cf0102';

    test('round-trips persisted fields and all loaded relations', () => {
        // ARRANGE
        // ACT
        const log = mapper.toDomain(loaded);
        // ASSERT
        expect(log).toMatchObject({
            application: {
                id: {
                    value: record.applicationId,
                },
            },
            workspace: {
                id: {
                    value: record.workspaceId,
                },
            },
            file: {
                id: {
                    value: record.fileId,
                },
                workspace: {
                    id: {
                        value: record.workspaceId,
                    },
                },
            },
            contentLength: {
                value: 9_007_199_254_740_993n,
            },
            responseTime: {
                value: 12.75,
            },
        });

        expect(mapper.toPersistence(log)).toEqual(record);
        expect(mapper.toDTO(log)).toEqual(toResponseLogDTO(log));
        for (const field of ['application', 'workspace', 'file'])
            expect(mapper.toPersistence(log)).not.toHaveProperty(field);
    });

    test.each([undefined, null])('preserves all IDs without loaded relations (%s)', (relation) => {
        // ARRANGE
        const input = { ...record, application: relation, workspace: relation, file: relation };
        // ACT
        const log = mapper.toDomain(input);
        // ASSERT
        expect(log).toMatchObject({
            application: null,
            workspace: null,
            file: null,
        });

        expect(mapper.toPersistence(log)).toEqual(record);
    });

    test('round-trips all nullable foreign keys without converting them into identities', () => {
        // ARRANGE
        const input = createResponseLogRecord({
            applicationId: null,
            workspaceId: null,
            fileId: null,
            contentLength: '0',
            responseTime: 0,
        });
        // ACT
        const log = mapper.toDomain(input);
        // ASSERT
        expect(log).toMatchObject({
            applicationId: null,
            workspaceId: null,
            fileId: null,
        });

        expect(mapper.toPersistence(log)).toEqual(input);
    });

    test('allows independently removed application and workspace links while validating remaining loaded relations', () => {
        // ARRANGE
        const withoutApplication = { ...loaded, applicationId: null, application: null };
        // ACT
        const first = mapper.toDomain(withoutApplication);
        // ASSERT
        expect(first).toMatchObject({
            applicationId: null,
            workspace: {
                id: {
                    value: record.workspaceId,
                },
            },
            file: {
                id: {
                    value: record.fileId,
                },
            },
        });

        const withoutWorkspace = { ...loaded, workspaceId: null, workspace: null };
        expect(mapper.toDomain(withoutWorkspace).file?.id.value).toBe(record.fileId);
    });

    test('preserves lengths larger than a signed 64-bit integer and isolates timestamps', () => {
        // ARRANGE
        const input = createResponseLogRecord({ contentLength: (2n ** 128n).toString() });
        const log = mapper.toDomain(input);
        // ACT
        const persisted = mapper.toPersistence(log);
        // ASSERT
        expect(log.contentLength.value).toBe(2n ** 128n);
        expect(persisted.contentLength).toBe(input.contentLength);
        expect(log.timestamp).not.toBe(input.timestamp);
        expect(persisted.timestamp).not.toBe(log.timestamp);
        input.timestamp.setUTCFullYear(2000);
        persisted.timestamp.setUTCFullYear(2001);
        expect(log.timestamp.getUTCFullYear()).toBe(2026);
    });

    test('preserves historical workspace context when the loaded file has moved', () => {
        // ARRANGE
        const moved = {
            ...loaded,
            file: { ...file, workspaceId: otherId, workspace: { ...workspace, id: otherId } },
        };
        // ACT
        const log = mapper.toDomain(moved);
        // ASSERT
        expect(log).toMatchObject({
            workspaceId: {
                value: record.workspaceId,
            },
            file: {
                workspaceId: {
                    value: otherId,
                },
            },
        });

        expect(mapper.toPersistence(log).workspaceId).toBe(record.workspaceId);
    });

    test.each([
        { application: { ...application, id: otherId } },
        { applicationId: null, application },
        { workspace: { ...workspace, id: otherId } },
        { workspace: { ...workspace, applicationId: otherId } },
        { workspaceId: null, workspace },
        { file: { ...file, id: otherId } },
        { file: { ...file, applicationId: otherId } },
        { file: { ...file, workspaceId: otherId } },
        { fileId: null, file },
        { file: { ...file, workspace: { ...workspace, applicationId: otherId } } },
        { contentLength: '1.5' },
        { contentLength: 123 },
        { responseTime: -1 },
        { timestamp: 'invalid' },
        { application: {} },
        { workspace: {} },
        { file: {} },
    ])('rejects malformed or inconsistent joined records: %o', (invalid) => {
        // ARRANGE
        // ACT
        const act = mapper.toDomain.bind(mapper, { ...loaded, ...invalid } as Parameters<
            typeof mapper.toDomain
        >[0]);

        // ASSERT
        expect(act).toThrow();
    });
});
