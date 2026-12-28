import { describe, expect, test } from 'vitest';

import {
    createUploadSession,
    createUploadSessionFileChunk,
    createUploadSessionRecord,
} from '../../../../../test/helpers/factories/upload-session.helper.ts';
import {
    createUploadSessionPartFileChunkUploadFixture,
    now,
} from '../../../../../test/helpers/fixtures/uploads/upload-session-part-file-chunk-upload.helper.ts';
import { MAXIMUM_FILE_CHUNK_SIZE_BYTES } from '../../../../domain/constants/upload-session.constants.ts';
import { DomainError } from '../../../../domain/errors/domain.error.ts';
import { StorageEngineObjectNotFoundError } from '../../../../domain/errors/storage-engine.errors.ts';
import type { DbTransactionPort } from '../../../../domain/ports/db-transaction.port.ts';
import { failure } from '../../../../domain/shared/result.shared.ts';
import { toUploadSessionFileChunkDTO } from '../../../dtos/upload-session/file-chunk.dto.ts';
import {
    UPLOAD_SESSION_NOT_FOUND,
    UPLOAD_SESSION_PART_NOT_FOUND,
} from '../../../responses/upload-sessions.responses.ts';
import { UploadSessionPartFileChunkUploadHandler } from './upload-session-part-file-chunk-upload.handler.ts';
import {
    INVALID_UPLOAD_SESSION_PART,
    UPLOAD_SESSION_CANNOT_ACCEPT_PART,
    UPLOAD_SESSION_CHUNK_FAILED_RETRY_REQUIRED,
    UPLOAD_SESSION_PART_CONTENT_CONFLICT,
} from './upload-session-part-file-chunk-upload.result.ts';

const { id: uploadSessionId, applicationId } = createUploadSessionRecord();

const command = { applicationId, uploadSessionId, partNumber: 1, chunkData: Buffer.from('abc') };

describe('UploadSessionPartFileChunkUploadHandler', () => {
    test('inserts a later part on its first write and compensates an insert failure', async () => {
        // ARRANGE
        const upload = createUploadSession({ totalSizeBytes: '524288003', partsOnDemand: true });
        const { handler, uploadSessionFileChunksRepository, storage, events } =
            createUploadSessionPartFileChunkUploadFixture(upload);
        uploadSessionFileChunksRepository.findByPartSign.mockResolvedValue(null);
        const error = new Error('Part insert failed');
        uploadSessionFileChunksRepository.insert.mockRejectedValueOnce(error);

        // ACT
        const result = handler.execute({ ...command, partNumber: 101 });

        // ASSERT
        await expect(result).rejects.toBe(error);
        expect(storage.remove).toHaveBeenCalledExactlyOnceWith(
            `${uploadSessionId}/upload-0000000101.part`,
            'staging'
        );
        expect(events).toEqual(['begin', 'rollback']);
        expect(uploadSessionFileChunksRepository.update).not.toHaveBeenCalled();
    });

    test('locks the owning session, stages bytes, and persists both progress records before commit', async () => {
        // ARRANGE
        const {
            handler,
            upload,
            chunk,
            uploadSessionsRepository,
            uploadSessionFileChunksRepository,
            storage,
            events,
        } = createUploadSessionPartFileChunkUploadFixture();
        storage.write.mockImplementation(async () => {
            events.push('write');
        });
        uploadSessionFileChunksRepository.update.mockImplementation(async (_id, part) => {
            events.push('chunk');
            return part;
        });
        uploadSessionsRepository.update.mockImplementation(async (_scope, session) => {
            events.push('session');
            return session;
        });

        // ACT
        const result = await handler.execute(command);

        // ASSERT
        expect(result).toEqual({ ok: true, value: toUploadSessionFileChunkDTO(chunk) });

        expect(storage.write).toHaveBeenCalledExactlyOnceWith(
            command.chunkData,
            chunk.objectId.value,
            'staging'
        );
        expect(chunk).toMatchObject({
            status: { value: 'completed' },
            totalCommittedOffset: { value: 3n },
            completedAt: now,
        });
        expect(upload).toMatchObject({
            status: { value: 'uploading' },
            lastChunkUploadedId: chunk.id,
            lastChunkUploadedAt: now,
        });
        expect(events).toEqual(['begin', 'write', 'chunk', 'session', 'commit']);
        expect(storage.remove).not.toHaveBeenCalled();
    });

    test('returns not found without accessing parts or staging for an unauthorized or absent session', async () => {
        // ARRANGE
        const { handler, uploadSessionsRepository, storage, events } =
            createUploadSessionPartFileChunkUploadFixture();
        uploadSessionsRepository.findByIdForUpdate.mockResolvedValue(null);
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toEqual(failure(UPLOAD_SESSION_NOT_FOUND));

        expect(storage.read).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'rollback']);
    });

    test.each(['committing', 'completed', 'aborted', 'expired', 'failed'] as const)(
        'rejects a %s session before writing',
        async (status) => {
            // ARRANGE
            const { handler, storage } = createUploadSessionPartFileChunkUploadFixture(
                createUploadSession({ status })
            );
            // ACT
            const actual = handler.execute(command);

            // ASSERT
            await expect(actual).resolves.toEqual(failure(UPLOAD_SESSION_CANNOT_ACCEPT_PART));
            expect(storage.write).not.toHaveBeenCalled();
        }
    );

    test.each([now, new Date(now.getTime() - 1)])(
        'rejects an expired active session (%s)',
        async (expiresAt) => {
            // ARRANGE
            const { handler, storage } = createUploadSessionPartFileChunkUploadFixture(
                createUploadSession({ expiresAt })
            );
            // ACT
            const actual = handler.execute(command);

            // ASSERT
            await expect(actual).resolves.toEqual(failure(UPLOAD_SESSION_CANNOT_ACCEPT_PART));
            expect(storage.read).not.toHaveBeenCalled();
        }
    );

    test.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
        'rejects invalid part number %s',
        async (partNumber) => {
            // ARRANGE
            const { handler } = createUploadSessionPartFileChunkUploadFixture();
            // ACT
            const actual = handler.execute({ ...command, partNumber });

            // ASSERT
            await expect(actual).resolves.toEqual(failure(INVALID_UPLOAD_SESSION_PART));
        }
    );

    test.each([undefined, '', 'not-a-uuid'])(
        'rejects a missing or invalid part ID (%s) when no part number is supplied',
        async (partId) => {
            // ARRANGE
            const { handler, storage, events } = createUploadSessionPartFileChunkUploadFixture();

            // ACT
            const actual = handler.execute({ ...command, partNumber: undefined, partId });

            // ASSERT
            await expect(actual).resolves.toEqual(failure(INVALID_UPLOAD_SESSION_PART));

            expect(storage.read).not.toHaveBeenCalled();
            expect(storage.write).not.toHaveBeenCalled();
            expect(events).toEqual(['begin', 'rollback']);
        }
    );

    test.each([undefined, 0, -1, 1.5, Number.NaN])(
        'uploads by part ID when part number %s is absent or invalid',
        async (partNumber) => {
            // ARRANGE
            const { handler, chunk, storage, events } =
                createUploadSessionPartFileChunkUploadFixture();

            // ACT
            const actual = handler.execute({
                ...command,
                partNumber,
                partId: chunk.id.value.toUpperCase(),
                partOffset: 0n,
            });

            // ASSERT
            await expect(actual).resolves.toMatchObject({
                ok: true,
                value: { id: chunk.id.value, totalCommittedOffset: '3', status: 'completed' },
            });

            expect(storage.write).toHaveBeenCalledExactlyOnceWith(
                command.chunkData,
                chunk.objectId.value,
                'staging'
            );
            expect(events).toEqual(['begin', 'commit']);
        }
    );

    test.each([applicationId, 'invalid-id'])(
        'prefers a valid part number when a part ID is also supplied (%s)',
        async (partId) => {
            // ARRANGE
            const { handler } = createUploadSessionPartFileChunkUploadFixture();

            // ACT
            const actual = handler.execute({ ...command, partId, partOffset: 0n });

            // ASSERT
            await expect(actual).resolves.toMatchObject({
                ok: true,
            });
        }
    );

    test.each([0n, 9_007_199_254_740_993n])(
        'uploads by exact starting offset %s without losing bigint precision',
        async (partOffset) => {
            // ARRANGE
            const chunk = createUploadSessionFileChunk({
                initialByte: partOffset,
                lastByte: partOffset + 3n,
            });
            const { handler, storage, events } = createUploadSessionPartFileChunkUploadFixture(
                createUploadSession({ totalSizeBytes: partOffset + 3n }),
                chunk
            );

            // ACT
            const actual = handler.execute({ ...command, partNumber: undefined, partOffset });

            // ASSERT
            await expect(actual).resolves.toMatchObject({
                ok: true,
                value: {
                    id: chunk.id.value,
                    initialByte: partOffset.toString(),
                    lastByte: (partOffset + 3n).toString(),
                    totalCommittedOffset: '3',
                    status: 'completed',
                },
            });

            expect(storage.write).toHaveBeenCalledExactlyOnceWith(
                command.chunkData,
                chunk.objectId.value,
                'staging'
            );
            expect(events).toEqual(['begin', 'commit']);
        }
    );

    test('falls back to a valid offset when the part number and ID are invalid', async () => {
        // ARRANGE
        const { handler } = createUploadSessionPartFileChunkUploadFixture(
            undefined,
            createUploadSessionFileChunk({ initialByte: '0', lastByte: '3' })
        );

        // ACT
        const actual = handler.execute({
            ...command,
            partNumber: -1,
            partId: 'invalid',
            partOffset: 0n,
        });

        // ASSERT
        await expect(actual).resolves.toMatchObject({ ok: true });
    });

    test.each([-1n, 1 as unknown as bigint, 1.5 as unknown as bigint])(
        'rejects invalid starting offset %s before accessing parts or staging',
        async (partOffset) => {
            // ARRANGE
            const { handler, storage, events } = createUploadSessionPartFileChunkUploadFixture();

            // ACT
            const actual = handler.execute({ ...command, partNumber: undefined, partOffset });

            // ASSERT
            await expect(actual).resolves.toEqual(failure(INVALID_UPLOAD_SESSION_PART));

            expect(storage.read).not.toHaveBeenCalled();
            expect(events).toEqual(['begin', 'rollback']);
        }
    );

    test('returns not found without staging when no part starts at the offset', async () => {
        // ARRANGE
        const { handler, uploadSessionFileChunksRepository, storage, events } =
            createUploadSessionPartFileChunkUploadFixture();
        uploadSessionFileChunksRepository.findByPartOffset.mockResolvedValue(null);

        // ACT
        const actual = handler.execute({ ...command, partNumber: undefined, partOffset: 1n });

        // ASSERT
        await expect(actual).resolves.toEqual(failure(UPLOAD_SESSION_PART_NOT_FOUND));

        expect(storage.read).not.toHaveBeenCalled();
        expect(uploadSessionFileChunksRepository.update).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'rollback']);
    });

    test('rolls back an offset lookup failure without accessing storage', async () => {
        // ARRANGE
        const { handler, uploadSessionFileChunksRepository, storage, events } =
            createUploadSessionPartFileChunkUploadFixture();
        const error = new Error('Part offset lookup failed');
        uploadSessionFileChunksRepository.findByPartOffset.mockRejectedValue(error);

        // ACT
        const actual = handler.execute({ ...command, partNumber: undefined, partOffset: 0n });

        // ASSERT
        await expect(actual).rejects.toBe(error);

        expect(storage.read).not.toHaveBeenCalled();
        expect(storage.remove).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'rollback']);
    });

    test('returns not found when the part ID does not belong to the owning session', async () => {
        // ARRANGE
        const { handler, chunk, uploadSessionFileChunksRepository, storage, events } =
            createUploadSessionPartFileChunkUploadFixture();
        uploadSessionFileChunksRepository.findById.mockResolvedValue(null);

        // ACT
        const actual = handler.execute({
            ...command,
            partNumber: undefined,
            partId: chunk.id.value,
        });

        // ASSERT
        await expect(actual).resolves.toEqual(failure(UPLOAD_SESSION_PART_NOT_FOUND));

        expect(storage.read).not.toHaveBeenCalled();
        expect(uploadSessionFileChunksRepository.update).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'rollback']);
    });

    test('rolls back a part ID lookup failure without accessing storage', async () => {
        // ARRANGE
        const { handler, chunk, uploadSessionFileChunksRepository, storage, events } =
            createUploadSessionPartFileChunkUploadFixture();
        const error = new Error('Part ID lookup failed');
        uploadSessionFileChunksRepository.findById.mockRejectedValue(error);

        // ACT
        const actual = handler.execute({
            ...command,
            partNumber: undefined,
            partId: chunk.id.value,
        });

        // ASSERT
        await expect(actual).rejects.toBe(error);

        expect(storage.read).not.toHaveBeenCalled();
        expect(storage.remove).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'rollback']);
    });

    test.each([
        Buffer.alloc(0),
        Buffer.alloc(MAXIMUM_FILE_CHUNK_SIZE_BYTES + 1),
        new Uint8Array(3) as Buffer,
    ])('rejects invalid payloads', async (chunkData) => {
        // ARRANGE
        const { handler, storage } = createUploadSessionPartFileChunkUploadFixture();
        // ACT
        const actual = handler.execute({ ...command, chunkData });

        // ASSERT
        await expect(actual).resolves.toEqual(failure(INVALID_UPLOAD_SESSION_PART));
        expect(storage.write).not.toHaveBeenCalled();
    });

    test('returns a missing part without creating staging', async () => {
        // ARRANGE
        const { handler, uploadSessionFileChunksRepository, storage } =
            createUploadSessionPartFileChunkUploadFixture();
        uploadSessionFileChunksRepository.findByPartSign.mockResolvedValue(null);
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toEqual(failure(UPLOAD_SESSION_PART_NOT_FOUND));
        expect(storage.read).not.toHaveBeenCalled();
    });

    test.each([
        ['aborted', UPLOAD_SESSION_CANNOT_ACCEPT_PART],
        ['failed', UPLOAD_SESSION_CHUNK_FAILED_RETRY_REQUIRED],
    ] as const)('rejects a %s part', async (status, reason) => {
        // ARRANGE
        const { handler, storage } = createUploadSessionPartFileChunkUploadFixture(
            undefined,
            createUploadSessionFileChunk({ initialByte: '0', lastByte: '3', status })
        );
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toEqual(failure(reason));
        expect(storage.write).not.toHaveBeenCalled();
    });

    test('requires explicit permission before retrying a failed part', async () => {
        // ARRANGE
        const { handler, storage, events } = createUploadSessionPartFileChunkUploadFixture(
            undefined,
            createUploadSessionFileChunk({ initialByte: '0', lastByte: '3', status: 'failed' })
        );

        // ACT
        const actual = handler.execute({ ...command, retryFailureAttempt: false });

        // ASSERT
        await expect(actual).resolves.toEqual(failure(UPLOAD_SESSION_CHUNK_FAILED_RETRY_REQUIRED));

        expect(storage.read).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'rollback']);
    });

    test.each([
        { name: 'missing', initial: null, writes: 1, removals: 0 },
        { name: 'identical', initial: Buffer.from('abc'), writes: 0, removals: 0 },
        { name: 'conflicting', initial: Buffer.from('xyz'), writes: 1, removals: 1 },
    ])(
        'retries a failed part with $name staging and preserves the uploaded bytes',
        async ({ initial, writes, removals }) => {
            // ARRANGE
            const {
                handler,
                storage,
                events,
                uploadSessionFileChunksRepository,
                uploadSessionsRepository,
            } = createUploadSessionPartFileChunkUploadFixture(
                undefined,
                createUploadSessionFileChunk({ initialByte: '0', lastByte: '3', status: 'failed' })
            );
            let staged = initial;
            storage.read.mockImplementation(async () => {
                if (staged === null) throw new StorageEngineObjectNotFoundError();
                return staged;
            });
            storage.remove.mockImplementation(async () => {
                staged = null;
            });
            storage.write.mockImplementation(async (data) => {
                expect(staged).toBeNull();
                staged = Buffer.from(data);
            });

            // ACT
            const actual = handler.execute({ ...command, retryFailureAttempt: true });

            // ASSERT
            await expect(actual).resolves.toMatchObject({
                ok: true,
                value: {
                    status: 'completed',
                    totalCommittedOffset: '3',
                    completedAt: now.toISOString(),
                },
            });

            expect(staged).toEqual(command.chunkData);
            expect(storage.write).toHaveBeenCalledTimes(writes);
            expect(storage.remove).toHaveBeenCalledTimes(removals);
            expect(uploadSessionFileChunksRepository.update).toHaveBeenCalledOnce();
            expect(uploadSessionsRepository.update).toHaveBeenCalledOnce();
            expect(events).toEqual(['begin', 'commit']);
        }
    );

    test('continues a retry when the conflicting staged object is already missing during removal', async () => {
        // ARRANGE
        const { handler, chunk, storage, events } = createUploadSessionPartFileChunkUploadFixture(
            undefined,
            createUploadSessionFileChunk({ initialByte: '0', lastByte: '3', status: 'failed' })
        );
        storage.read.mockResolvedValue(Buffer.from('xyz'));
        storage.remove.mockRejectedValue(new StorageEngineObjectNotFoundError());

        // ACT
        const actual = handler.execute({ ...command, retryFailureAttempt: true });

        // ASSERT
        await expect(actual).resolves.toMatchObject({ ok: true });

        expect(storage.write).toHaveBeenCalledExactlyOnceWith(
            command.chunkData,
            chunk.objectId.value,
            'staging'
        );
        expect(events).toEqual(['begin', 'commit']);
    });

    test('rolls back a retry when conflicting staging cannot be removed', async () => {
        // ARRANGE
        const { handler, storage, uploadSessionFileChunksRepository, events } =
            createUploadSessionPartFileChunkUploadFixture(
                undefined,
                createUploadSessionFileChunk({ initialByte: '0', lastByte: '3', status: 'failed' })
            );
        const error = new Error('Staging removal failed');
        storage.read.mockResolvedValue(Buffer.from('xyz'));
        storage.remove.mockRejectedValue(error);

        // ACT
        const actual = handler.execute({ ...command, retryFailureAttempt: true });

        // ASSERT
        await expect(actual).rejects.toBe(error);

        expect(storage.write).not.toHaveBeenCalled();
        expect(uploadSessionFileChunksRepository.update).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'rollback']);
    });

    test('does not persist progress when writing replacement staging fails', async () => {
        // ARRANGE
        const { handler, storage, uploadSessionFileChunksRepository, events } =
            createUploadSessionPartFileChunkUploadFixture(
                undefined,
                createUploadSessionFileChunk({ initialByte: '0', lastByte: '3', status: 'failed' })
            );
        const error = new Error('Replacement write failed');
        storage.read.mockResolvedValue(Buffer.from('xyz'));
        storage.write.mockRejectedValue(error);

        // ACT
        const actual = handler.execute({ ...command, retryFailureAttempt: true });

        // ASSERT
        await expect(actual).rejects.toBe(error);

        expect(storage.remove).toHaveBeenCalledOnce();
        expect(uploadSessionFileChunksRepository.update).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'rollback']);
    });

    test('removes replacement staging when retry progress cannot be persisted', async () => {
        // ARRANGE
        const { handler, chunk, storage, uploadSessionsRepository, events } =
            createUploadSessionPartFileChunkUploadFixture(
                undefined,
                createUploadSessionFileChunk({ initialByte: '0', lastByte: '3', status: 'failed' })
            );
        const error = new Error('Retry persistence failed');
        storage.read.mockResolvedValue(Buffer.from('xyz'));
        uploadSessionsRepository.update.mockRejectedValue(error);

        // ACT
        const actual = handler.execute({ ...command, retryFailureAttempt: true });

        // ASSERT
        await expect(actual).rejects.toBe(error);

        expect(storage.remove.mock.calls).toEqual([
            [chunk.objectId.value, 'staging'],
            [chunk.objectId.value, 'staging'],
        ]);
        expect(storage.write).toHaveBeenCalledOnce();
        expect(events).toEqual(['begin', 'rollback']);
    });

    test.each([
        { initialByte: '0', lastByte: '2' },
        { initialByte: '0', lastByte: '4' },
        { initialByte: '2', lastByte: '5' },
        { initialByte: '0', lastByte: '3', totalCommittedOffset: '4' },
        { initialByte: '0', lastByte: '3', status: 'completed' as const },
        {
            initialByte: '0',
            lastByte: '3',
            status: 'completed' as const,
            totalCommittedOffset: '3',
        },
    ])('rejects inconsistent part sizes or completion metadata (%o)', async (overrides) => {
        // ARRANGE
        const { handler, storage } = createUploadSessionPartFileChunkUploadFixture(
            undefined,
            createUploadSessionFileChunk(overrides)
        );
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toEqual(failure(INVALID_UPLOAD_SESSION_PART));
        expect(storage.read).not.toHaveBeenCalled();
    });

    test('supports out of order parts using bigint byte ranges and the persisted object name', async () => {
        // ARRANGE
        const chunk = createUploadSessionFileChunk({
            partSign: 2,
            initialByte: '9007199254740993',
            lastByte: '9007199254740996',
            objectId: `${uploadSessionId}/upload-0000000002.part`,
            status: 'uploading',
            totalCommittedOffset: '1',
        });
        const { handler, storage } = createUploadSessionPartFileChunkUploadFixture(
            createUploadSession({ status: 'uploading', totalSizeBytes: '9007199254740996' }),
            chunk
        );
        // ACT
        const actual = handler.execute({ ...command, partNumber: 2 });

        // ASSERT
        await expect(actual).resolves.toMatchObject({
            ok: true,
            value: { totalCommittedOffset: '3', status: 'completed' },
        });
        expect(storage.write).toHaveBeenCalledExactlyOnceWith(
            command.chunkData,
            chunk.objectId.value,
            'staging'
        );
    });

    test('reuses identical staging left by an interrupted attempt', async () => {
        // ARRANGE
        const { handler, storage, uploadSessionFileChunksRepository } =
            createUploadSessionPartFileChunkUploadFixture();
        storage.read.mockResolvedValue(Buffer.from('abc'));
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toMatchObject({ ok: true });
        expect(storage.write).not.toHaveBeenCalled();
        expect(uploadSessionFileChunksRepository.update).toHaveBeenCalledOnce();
    });

    test.each([undefined, false, true])(
        'accepts an identical completed retry without updating timestamps or progress (retryFailureAttempt=%s)',
        async (retryFailureAttempt) => {
            // ARRANGE
            const completedAt = new Date(now.getTime() - 1000);
            const {
                handler,
                chunk,
                storage,
                uploadSessionFileChunksRepository,
                uploadSessionsRepository,
            } = createUploadSessionPartFileChunkUploadFixture(
                undefined,
                createUploadSessionFileChunk({
                    initialByte: '0',
                    lastByte: '3',
                    status: 'completed',
                    totalCommittedOffset: '3',
                    completedAt,
                })
            );
            storage.read.mockResolvedValue(Buffer.from('abc'));
            // ACT
            const actual = handler.execute({ ...command, retryFailureAttempt });

            // ASSERT
            await expect(actual).resolves.toEqual({
                ok: true,
                value: toUploadSessionFileChunkDTO(chunk),
            });
            expect(storage.write).not.toHaveBeenCalled();
            expect(uploadSessionFileChunksRepository.update).not.toHaveBeenCalled();
            expect(uploadSessionsRepository.update).not.toHaveBeenCalled();
        }
    );

    test.each([undefined, false, true])(
        'preserves acknowledged content when completed bytes conflict, even if writes would fail (retryFailureAttempt=%s)',
        async (retryFailureAttempt) => {
            // ARRANGE
            const completedAt = new Date(now.getTime() - 1000);
            const chunk = createUploadSessionFileChunk({
                initialByte: '0',
                lastByte: '3',
                status: 'completed',
                totalCommittedOffset: '3',
                completedAt,
            });
            const {
                handler,
                storage,
                uploadSessionFileChunksRepository,
                uploadSessionsRepository,
                events,
            } = createUploadSessionPartFileChunkUploadFixture(
                createUploadSession(
                    {
                        status: 'uploading',
                        totalSizeBytes: '3',
                        lastChunkUploadedId: chunk.id.value,
                        lastChunkUploadedAt: completedAt,
                    },
                    [chunk]
                ),
                chunk
            );
            const acknowledged = toUploadSessionFileChunkDTO(chunk);
            storage.read.mockResolvedValue(command.chunkData);
            storage.write.mockRejectedValue(
                Object.assign(new Error('No space left on device'), { code: 'ENOSPC' })
            );

            // ACT
            const actual = handler.execute({
                ...command,
                chunkData: Buffer.from('xyz'),
                retryFailureAttempt,
            });

            // ASSERT
            await expect(actual).resolves.toEqual(failure(UPLOAD_SESSION_PART_CONTENT_CONFLICT));

            expect(storage.remove).not.toHaveBeenCalled();
            expect(storage.write).not.toHaveBeenCalled();
            expect(uploadSessionFileChunksRepository.update).not.toHaveBeenCalled();
            expect(uploadSessionsRepository.update).not.toHaveBeenCalled();
            expect(toUploadSessionFileChunkDTO(chunk)).toEqual(acknowledged);
            expect(events).toEqual(['begin', 'rollback']);
        }
    );

    test('preserves different existing content and reports a conflict', async () => {
        // ARRANGE
        const { handler, storage, uploadSessionFileChunksRepository, events } =
            createUploadSessionPartFileChunkUploadFixture();
        storage.read.mockResolvedValue(Buffer.from('xyz'));
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toEqual(failure(UPLOAD_SESSION_PART_CONTENT_CONFLICT));
        expect(storage.write).not.toHaveBeenCalled();
        expect(storage.remove).not.toHaveBeenCalled();
        expect(uploadSessionFileChunksRepository.update).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'rollback']);
    });

    test.each([
        'lookup',
        'part lookup',
        'read',
        'write',
        'chunk update',
        'session update',
    ] as const)(
        'rolls back a %s failure and only cleans up a successful owned write',
        async (stage) => {
            // ARRANGE
            const {
                handler,
                storage,
                uploadSessionsRepository,
                uploadSessionFileChunksRepository,
                events,
            } = createUploadSessionPartFileChunkUploadFixture();
            const error = new Error(`${stage} failed`);
            if (stage === 'lookup')
                uploadSessionsRepository.findByIdForUpdate.mockRejectedValue(error);
            if (stage === 'part lookup')
                uploadSessionFileChunksRepository.findByPartSign.mockRejectedValue(error);
            if (stage === 'read') storage.read.mockRejectedValue(error);
            if (stage === 'write') storage.write.mockRejectedValue(error);
            if (stage === 'chunk update')
                uploadSessionFileChunksRepository.update.mockRejectedValue(error);
            if (stage === 'session update')
                uploadSessionsRepository.update.mockRejectedValue(error);

            // ACT
            const actual = handler.execute(command);

            // ASSERT
            await expect(actual).rejects.toBe(error);
            expect(events).toEqual(['begin', 'rollback']);
            if (stage === 'chunk update' || stage === 'session update') {
                expect(storage.remove).toHaveBeenCalledExactlyOnceWith(
                    `${uploadSessionId}/upload-0000000001.part`,
                    'staging'
                );
            } else {
                expect(storage.remove).not.toHaveBeenCalled();
            }
        }
    );

    test('retains reused staging after a database failure', async () => {
        // ARRANGE
        const { handler, storage, uploadSessionFileChunksRepository } =
            createUploadSessionPartFileChunkUploadFixture();
        const error = new Error('Database failed');
        storage.read.mockResolvedValue(Buffer.from('abc'));
        uploadSessionFileChunksRepository.update.mockRejectedValue(error);
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(storage.remove).not.toHaveBeenCalled();
    });

    test('reports both persistence and cleanup errors', async () => {
        // ARRANGE
        const { handler, storage, uploadSessionsRepository, events } =
            createUploadSessionPartFileChunkUploadFixture();
        const error = new Error('Database failed');
        const cleanupError = new Error('Cleanup failed');
        uploadSessionsRepository.update.mockRejectedValue(error);
        storage.remove.mockRejectedValue(cleanupError);
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toMatchObject({
            errors: [error, cleanupError],
        });
        expect(events).toEqual(['begin', 'rollback']);
    });

    test('preserves the persistence error when its staged object is already missing during cleanup', async () => {
        // ARRANGE
        const { handler, chunk, storage, uploadSessionsRepository, events } =
            createUploadSessionPartFileChunkUploadFixture();
        const error = new Error('Database failed');
        uploadSessionsRepository.update.mockRejectedValue(error);
        storage.remove.mockRejectedValue(new StorageEngineObjectNotFoundError());

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);

        expect(storage.remove).toHaveBeenCalledExactlyOnceWith(chunk.objectId.value, 'staging');
        expect(events).toEqual(['begin', 'rollback']);
    });

    test('keeps staging when the transaction fails after its callback, allowing safe retry', async () => {
        // ARRANGE
        const { dependencies, storage, uploadSessionFileChunksRepository } =
            createUploadSessionPartFileChunkUploadFixture();
        const transaction = dependencies.dbTransaction;
        const error = new Error('Commit outcome unknown');
        const dbTransaction: DbTransactionPort<
            Parameters<Parameters<typeof transaction.execute>[0]>[0]
        > = {
            async execute(operation) {
                await transaction.execute(operation);
                throw error;
            },
        };
        const handler = new UploadSessionPartFileChunkUploadHandler({
            ...dependencies,
            dbTransaction,
        });
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(storage.remove).not.toHaveBeenCalled();
        storage.read.mockResolvedValue(command.chunkData);
        uploadSessionFileChunksRepository.update.mockClear();
        await expect(
            new UploadSessionPartFileChunkUploadHandler(dependencies).execute(command)
        ).resolves.toMatchObject({ ok: true });
        expect(uploadSessionFileChunksRepository.update).not.toHaveBeenCalled();
    });

    test('validates identifiers within the transaction', async () => {
        // ARRANGE
        const { handler, events } = createUploadSessionPartFileChunkUploadFixture();
        // ACT
        const actual = handler.execute({ ...command, uploadSessionId: 'invalid' });

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(DomainError);
        expect(events).toEqual(['begin', 'rollback']);
    });
});
