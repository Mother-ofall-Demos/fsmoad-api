import { randomUUID } from 'node:crypto';

import { ForeignKeyConstraintError, UniqueConstraintError } from 'sequelize';
import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import {
    createUploadSession,
    createUploadSessionFileChunk,
    createUploadSessionFileChunkRecord,
} from '../../../../../test/helpers/factories/upload-session.helper.ts';
import { createWorkspace } from '../../../../../test/helpers/factories/workspace.helper.ts';
import { createUploadSessionsRepositoryIntegrationFixture } from '../../../../../test/helpers/fixtures/integration/upload-sessions.helper.ts';
import { useIntegrationFixture } from '../../../../../test/helpers/shared/integration-fixture.helper.ts';
import { EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { FileNameAlreadyExistsError } from '../../../../domain/errors/file.errors.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { UPLOAD_SESSION_STATUS } from '../../../../domain/types/upload-session/session-status.types.ts';
import { Id as SessionId } from '../../../../domain/value-objects/upload-session/session-id.vo.ts';
import { UPLOAD_SESSION_FILE_CHUNK_CONSTRAINTS } from '../../constraints/upload-session-file-chunk.constraints.ts';

describe('Upload session repositories in PostgreSQL', () => {
    const integrationFixture = useIntegrationFixture(
        createUploadSessionsRepositoryIntegrationFixture
    );

    test.each([
        [UPLOAD_SESSION_STATUS.CREATED, true],
        [UPLOAD_SESSION_STATUS.UPLOADING, true],
        [UPLOAD_SESSION_STATUS.COMMITTING, true],
        [UPLOAD_SESSION_STATUS.COMPLETED, true],
        [UPLOAD_SESSION_STATUS.ABORTED, false],
        [UPLOAD_SESSION_STATUS.EXPIRED, false],
        [UPLOAD_SESSION_STATUS.FAILED, false],
    ] as const)('reserves names for %s sessions: %s', async (status, reserved) => {
        // ARRANGE
        const { app, session } = integrationFixture();
        const { uploadSessionsRepository } = app.diContainer.cradle;
        const scope = { applicationId: session.applicationId, workspaceId: session.workspaceId };
        const existing = await uploadSessionsRepository.insert(
            scope,
            createUploadSession({
                id: randomUUID(),
                applicationId: session.applicationId.value,
                workspaceId: session.workspaceId.value,
                name: 'status-name',
                status,
            })
        );
        // ACT
        const actual = await uploadSessionsRepository.existsByName(
            scope,
            existing.namespace,
            existing.name
        );

        // ASSERT
        expect(actual).toBe(reserved);
        const replacement = createUploadSession({
            id: randomUUID(),
            applicationId: session.applicationId.value,
            workspaceId: session.workspaceId.value,
            name: existing.name.value,
        });

        const insertion = uploadSessionsRepository.insert(scope, replacement);
        await (reserved
            ? expect(insertion).rejects.toBeInstanceOf(FileNameAlreadyExistsError)
            : expect(insertion).resolves.toEqual(replacement));
        expect(await uploadSessionsRepository.findById(scope, existing.id)).toMatchObject({
            id: existing.id,
            status: existing.status,
        });
    });

    test('persists exact byte counts and maps progress with numerically ordered chunks', async () => {
        // ARRANGE
        const { app, session, workspace } = integrationFixture();
        const { uploadSessionsRepository: sessions, uploadSessionFileChunksRepository: chunks } =
            app.diContainer.cradle;
        const { applicationId, id } = session;
        // ACT
        const existing = await sessions.findByIdWithChunks(applicationId, id);
        // ASSERT
        expect(existing).toEqual(session);
        expect(existing?.lastChunkUploadedId).toBeNull();
        expect(existing?.totalSizeBytes.value).toBe(9_007_199_254_740_995n);
        const first = createUploadSessionFileChunk({
            uploadId: id.value,
            partSign: 2,
            initialByte: 0n,
            lastByte: 9_007_199_254_740_992n,
        });
        const last = createUploadSessionFileChunk({
            id: randomUUID(),
            uploadId: id.value,
            partSign: 10,
            objectId: `${id.value}/upload-0000000010.part`,
        });
        expect(await chunks.insert(id, last)).toEqual(last);
        expect(await chunks.insert(id, first)).toEqual(first);

        const completedAt = new Date('2026-11-10T10:03:00.123Z');
        const completed = await chunks.update(
            id,
            createUploadSessionFileChunk({
                id: last.id.value,
                uploadId: id.value,
                partSign: 1,
                status: 'completed',
                totalCommittedOffset: 9_007_199_254_740_993n,
                completedAt,
            })
        );
        expect(completed.partSign.value).toBe(10);
        expect(completed.totalCommittedOffset.value).toBe(9_007_199_254_740_993n);
        expect(completed.lastByte.value).toBe(9_007_199_254_740_994n);
        expect(await chunks.findByPartSign(id, last.partSign)).toEqual(completed);
        await expect(chunks.getAll(id)).resolves.toMatchObject({ pagination: { totalRecords: 2 } });

        const progressProperties = {
            id: id.value,
            applicationId: applicationId.value,
            workspaceId: session.workspaceId.value,
            status: 'uploading' as const,
            lastChunkUploadedId: last.id.value,
            lastChunkUploadedAt: completedAt,
        };
        const progress = createUploadSession(progressProperties);
        await expect(sessions.update({ applicationId: applicationId }, progress)).resolves.toEqual(
            progress
        );
        await expect(sessions.getAll({ applicationId: applicationId })).resolves.toMatchObject({
            data: [createUploadSession({ ...progressProperties, workspace })],
            pagination: { totalRecords: 1 },
        });

        const loaded = await sessions.findByIdWithChunks(applicationId, id);
        expect(loaded?.workspace).toEqual(workspace);
        expect(loaded?.fileChunks).toEqual([first, completed]);
        expect(loaded?.lastChunkUploaded).toBe(loaded?.fileChunks[1]);
        expect(loaded?.lastChunkUploadedAt).toEqual(completedAt);
    });

    test('requires unique names within each workspace and namespace', async () => {
        // ARRANGE
        const { app, session } = integrationFixture();
        const { uploadSessionsRepository: sessions, workspacesRepository } = app.diContainer.cradle;
        const { applicationId, workspaceId, name, namespace } = session;
        const properties = {
            applicationId: applicationId.value,
            workspaceId: workspaceId.value,
            name: name.value,
            namespace: namespace.value,
        };
        const duplicate = createUploadSession({
            ...properties,
            id: randomUUID(),
            extension: 'txt',
            status: 'completed',
        });
        // ACT
        const actual = sessions.insert({ applicationId: applicationId }, duplicate);

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(FileNameAlreadyExistsError);

        const inAnotherNamespace = createUploadSession({
            ...properties,
            id: randomUUID(),
            namespace: 'archive',
        });
        await expect(
            sessions.insert({ applicationId: applicationId }, inAnotherNamespace)
        ).resolves.toEqual(inAnotherNamespace);

        const anotherWorkspace = await workspacesRepository.insert(
            applicationId,
            createWorkspace({
                id: randomUUID(),
                applicationId: applicationId.value,
                name: 'another-workspace',
                slug: 'another-workspace',
            })
        );
        const inAnotherWorkspace = createUploadSession({
            ...properties,
            id: randomUUID(),
            workspaceId: anotherWorkspace.id.value,
        });
        await expect(
            sessions.insert({ applicationId: applicationId }, inAnotherWorkspace)
        ).resolves.toEqual(inAnotherWorkspace);
    });

    test('scopes reads and writes and prevents references to another tenant or session', async () => {
        // ARRANGE
        const { app, session, workspace } = integrationFixture();
        const {
            applicationsRepository,
            uploadSessionsRepository: sessions,
            uploadSessionFileChunksRepository: chunks,
        } = app.diContainer.cradle;
        const other = await applicationsRepository.insert(createApplication({ id: randomUUID() }));
        const anotherSession = createUploadSession({
            id: randomUUID(),
            applicationId: session.applicationId.value,
            workspaceId: session.workspaceId.value,
            workspace,
            name: 'another-file',
        });
        await sessions.insert({ applicationId: session.applicationId }, anotherSession);
        const chunk = createUploadSessionFileChunk({ uploadId: session.id.value });
        await chunks.insert(session.id, chunk);

        // ACT
        const actual = sessions.getAll({ applicationId: other.id });

        // ASSERT
        await expect(actual).resolves.toMatchObject({
            data: [],
        });
        await expect(
            sessions.findById({ applicationId: other.id }, session.id)
        ).resolves.toBeNull();
        await expect(sessions.findByIdWithChunks(other.id, session.id)).resolves.toBeNull();
        await expect(sessions.delete({ applicationId: other.id }, session.id)).rejects.toThrow(
            EntityNotFoundError
        );
        await expect(chunks.findById(anotherSession.id, chunk.id)).resolves.toBeNull();
        await expect(chunks.findByPartSign(anotherSession.id, chunk.partSign)).resolves.toBeNull();
        await expect(chunks.delete(anotherSession.id, chunk.id)).rejects.toThrow(
            EntityNotFoundError
        );

        const wrongWorkspace = createUploadSession({
            id: randomUUID(),
            applicationId: other.id.value,
            workspaceId: session.workspaceId.value,
            name: 'wrong-workspace-file',
        });
        await expect(sessions.insert({ applicationId: other.id }, wrongWorkspace)).rejects.toThrow(
            ForeignKeyConstraintError
        );
        const wrongLastChunk = createUploadSession({
            id: anotherSession.id.value,
            applicationId: anotherSession.applicationId.value,
            workspaceId: anotherSession.workspaceId.value,
            lastChunkUploadedId: chunk.id.value,
        });
        await expect(
            sessions.update({ applicationId: anotherSession.applicationId }, wrongLastChunk)
        ).rejects.toThrow(ForeignKeyConstraintError);
        await expect(
            sessions.findById({ applicationId: anotherSession.applicationId }, anotherSession.id)
        ).resolves.toEqual(anotherSession);
    });

    test('enforces unique parts and cascades chunk deletion from the parent', async () => {
        // ARRANGE
        const { app, session } = integrationFixture();
        const { uploadSessionsRepository: sessions, uploadSessionFileChunksRepository: chunks } =
            app.diContainer.cradle;
        const { applicationId, id } = session;
        const chunk = createUploadSessionFileChunk({ uploadId: id.value });
        await chunks.insert(id, chunk);
        const duplicatePart = createUploadSessionFileChunk({
            id: randomUUID(),
            uploadId: id.value,
            objectId: `${id.value}/upload-0000000002.part`,
        });
        // ACT
        const actual = chunks.insert(id, duplicatePart);

        // ASSERT
        await expect(actual).rejects.toThrow(UniqueConstraintError);

        await sessions.update(
            { applicationId: applicationId },
            createUploadSession({
                id: id.value,
                applicationId: applicationId.value,
                workspaceId: session.workspaceId.value,
                lastChunkUploadedId: chunk.id.value,
            })
        );
        await expect(chunks.delete(id, chunk.id)).rejects.toThrow(ForeignKeyConstraintError);
        await sessions.delete({ applicationId: applicationId }, id);
        await expect(chunks.findById(id, chunk.id)).resolves.toBeNull();
    });

    test('commits associated inserts together and rolls back progress and chunk writes', async () => {
        // ARRANGE
        const { app, session, workspace } = integrationFixture();
        const {
            dbTransaction,
            uploadSessionsRepository: sessions,
            uploadSessionFileChunksRepository: chunks,
        } = app.diContainer.cradle;
        const id = randomUUID();
        const chunk = createUploadSessionFileChunk({ id: randomUUID(), uploadId: id });
        const sessionProperties = {
            id,
            applicationId: session.applicationId.value,
            workspaceId: session.workspaceId.value,
            name: 'transactional-file',
            lastChunkUploadedId: chunk.id.value,
        };
        const created = createUploadSession(sessionProperties);

        // ACT
        await dbTransaction.execute(
            async ({ uploadSessionsRepository, uploadSessionFileChunksRepository }) => {
                await uploadSessionsRepository.insert(
                    { applicationId: created.applicationId },
                    created
                );
                await uploadSessionFileChunksRepository.insert(created.id, chunk);
                return success(created.id);
            }
        );
        const persisted = await sessions.findByIdWithChunks(created.applicationId, created.id);
        // ASSERT
        expect(persisted?.lastChunkUploaded).toEqual(chunk);

        await dbTransaction.execute(
            async ({ uploadSessionsRepository, uploadSessionFileChunksRepository }) => {
                expect(
                    await uploadSessionsRepository.findByIdForUpdate(
                        created.applicationId,
                        created.id
                    )
                ).toEqual(created);
                await uploadSessionsRepository.update(
                    { applicationId: created.applicationId },
                    createUploadSession({
                        id,
                        applicationId: created.applicationId.value,
                        status: 'aborted',
                    })
                );
                await uploadSessionFileChunksRepository.delete(created.id, chunk.id);
                expect(
                    await uploadSessionFileChunksRepository.findById(created.id, chunk.id)
                ).toBeNull();
                return failure('rollback');
            }
        );
        await expect(
            sessions.findById({ applicationId: created.applicationId }, created.id)
        ).resolves.toEqual(createUploadSession({ ...sessionProperties, workspace }));
        await expect(chunks.findById(created.id, chunk.id)).resolves.toEqual(chunk);
    });

    test('lists only the session parts that have committed bytes', async () => {
        // ARRANGE
        const { app, session, workspace } = integrationFixture();
        const { uploadSessionsRepository: sessions, uploadSessionFileChunksRepository: chunks } =
            app.diContainer.cradle;
        const { applicationId, workspaceId, id } = session;
        const anotherSession = createUploadSession({
            id: randomUUID(),
            applicationId: applicationId.value,
            workspaceId: workspaceId.value,
            workspace,
            name: 'another-file',
        });
        await sessions.insert({ applicationId }, anotherSession);
        const part = (uploadId: string, partSign: number, totalCommittedOffset: bigint) =>
            createUploadSessionFileChunk({
                id: randomUUID(),
                uploadId,
                partSign,
                totalCommittedOffset,
                objectId: `${uploadId}/upload-${String(partSign).padStart(10, '0')}.part`,
            });
        const empty = part(id.value, 1, 0n);
        const started = part(id.value, 2, 1n);
        const large = part(id.value, 3, 9_007_199_254_740_993n);
        const otherSession = part(anotherSession.id.value, 1, 5n);
        await chunks.insertMany([empty, started, large]);
        await chunks.insert(anotherSession.id, otherSession);

        // ACT
        const parts = await chunks.getUploadPartsWithOffsetContent(id);
        expect(await chunks.getCommittedBytes(id)).toBe(9_007_199_254_740_994n);
        // ASSERT
        expect(parts.toSorted((left, right) => left.partSign.value - right.partSign.value)).toEqual(
            [started, large]
        );
        await expect(
            chunks.getUploadPartsWithOffsetContent(SessionId.from(randomUUID()))
        ).resolves.toEqual([]);
    });

    test('rejects negative and fractional committed offsets in the database', async () => {
        // ARRANGE
        const { app, session } = integrationFixture();
        const { uploadSessionFileChunkModel } = app.diContainer.cradle;
        const constraint = UPLOAD_SESSION_FILE_CHUNK_CONSTRAINTS.TOTAL_COMMITTED_OFFSET_VALID;
        const record = createUploadSessionFileChunkRecord({ uploadId: session.id.value });
        // ACT
        for (const totalCommittedOffset of ['-1', '1.5']) {
            await expect(
                uploadSessionFileChunkModel.create({ ...record, totalCommittedOffset })
            ).rejects.toThrow(constraint);
        }

        await uploadSessionFileChunkModel.create(record);
        // ASSERT
        await expect(
            uploadSessionFileChunkModel.update(
                { totalCommittedOffset: '-1' },
                { where: { id: record.id } }
            )
        ).rejects.toThrow(constraint);
    });
});
