import { randomUUID } from 'node:crypto';

import { describe, expect, test } from 'vitest';

import {
    createUploadSession,
    createUploadSessionFileChunk,
} from '../../../../../test/helpers/factories/upload-session.helper.ts';
import {
    createIntegrationUploadPart,
    createUploadChunksRepositoryIntegrationFixture,
} from '../../../../../test/helpers/fixtures/integration/upload-session-file-chunks.helper.ts';
import { useIntegrationFixture } from '../../../../../test/helpers/shared/integration-fixture.helper.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { InitialByte } from '../../../../domain/value-objects/upload-session/initial-byte.vo.ts';
import { Id as SessionId } from '../../../../domain/value-objects/upload-session/session-id.vo.ts';

describe('Upload session part lookups in PostgreSQL', () => {
    const integrationFixture = useIntegrationFixture(
        createUploadChunksRepositoryIntegrationFixture
    );

    test.each(['missing', 'created', 'failed', 'partial'] as const)(
        'stops the resume offset at a %s middle part and counts later committed bytes',
        async (gap) => {
            // ARRANGE
            const { app, session } = integrationFixture();
            const { uploadSessionFileChunksRepository: chunks, utcDateService } =
                app.diContainer.cradle;
            const first = createIntegrationUploadPart(session.id.value, 1, 0n, 5n);
            // A missing sign must stop progress even if the remaining byte ranges touch.
            const lastStart = gap === 'missing' ? 5n : 10n;
            const last = createIntegrationUploadPart(
                session.id.value,
                3,
                lastStart,
                lastStart + 3n
            );
            first.complete(utcDateService);
            last.complete(utcDateService);
            await chunks.insertMany([last, first]);
            if (gap !== 'missing') {
                const middle = createUploadSessionFileChunk({
                    uploadId: session.id.value,
                    partSign: 2,
                    initialByte: '5',
                    lastByte: '10',
                    status: gap === 'partial' ? 'uploading' : gap,
                    totalCommittedOffset: gap === 'partial' ? '2' : '0',
                    objectId: `${session.id.value}/upload-0000000002.part`,
                });
                await chunks.insert(session.id, middle);
            }

            // ACT
            const progress = await chunks.getUploadProgress(session.id);

            // ASSERT
            expect(progress).toEqual({
                resumeOffset: 5n,
                committedBytes: gap === 'partial' ? 10n : 8n,
            });
        }
    );

    test('keeps the first gap when a later part resumes a contiguous sequence above safe integer precision', async () => {
        // ARRANGE
        const { app, session } = integrationFixture();
        const { uploadSessionFileChunksRepository: chunks, utcDateService } =
            app.diContainer.cradle;
        const boundary = 9_007_199_254_740_993n;
        const parts = [
            createIntegrationUploadPart(session.id.value, 1, 0n, boundary),
            createIntegrationUploadPart(session.id.value, 2, boundary + 1n, boundary + 3n),
            createIntegrationUploadPart(session.id.value, 3, boundary + 3n, boundary + 4n),
        ];
        for (const part of parts) part.complete(utcDateService);
        await chunks.insertMany(parts);

        // ACT
        const progress = await chunks.getUploadProgress(session.id);

        // ASSERT
        expect(progress).toEqual({ resumeOffset: boundary, committedBytes: boundary + 3n });
        expect(await chunks.getUploadProgress(SessionId.from(randomUUID()))).toEqual({
            resumeOffset: 0n,
            committedBytes: 0n,
        });
    });

    test('matches zero and exact part starts, returning null for interior offsets and the final end', async () => {
        // ARRANGE
        const { app, session } = integrationFixture();
        const chunks = app.diContainer.cradle.uploadSessionFileChunksRepository;
        const first = createIntegrationUploadPart(session.id.value, 1, 0n, 5n);
        const second = createIntegrationUploadPart(session.id.value, 2, 5n, 10n);
        first.complete(app.diContainer.cradle.utcDateService);
        await chunks.insertMany([first, second]);

        // ACT
        const actual = chunks.findByPartOffset(session.id, InitialByte.from(0n));

        // ASSERT
        await expect(actual).resolves.toEqual(first);
        await expect(chunks.findByPartOffset(session.id, InitialByte.from(5n))).resolves.toEqual(
            second
        );
        for (const offset of [1n, 4n, 9n, 10n]) {
            await expect(
                chunks.findByPartOffset(session.id, InitialByte.from(offset))
            ).resolves.toBeNull();
        }
    });

    test('distinguishes adjacent offsets above Number.MAX_SAFE_INTEGER and supports offsets beyond BIGINT', async () => {
        // ARRANGE
        const { app, session } = integrationFixture();
        const chunks = app.diContainer.cradle.uploadSessionFileChunksRepository;
        const offsets = [
            9_007_199_254_740_992n,
            9_007_199_254_740_993n,
            18_446_744_073_709_551_617n,
        ];
        const parts = offsets.map((offset, index) =>
            createIntegrationUploadPart(session.id.value, index + 1, offset, offset + 1n)
        );
        await chunks.insertMany(parts);

        // ACT
        for (const chunk of parts) {
            await expect(chunks.findByPartOffset(session.id, chunk.initialByte)).resolves.toEqual(
                chunk
            );
        }
        // ASSERT
        await expect(
            chunks.findByPartOffset(session.id, InitialByte.from(offsets[1]! + 1n))
        ).resolves.toBeNull();
    });

    test('isolates identical offsets across sessions and returns null for missing sessions or offsets', async () => {
        // ARRANGE
        const { app, session } = integrationFixture();
        const { uploadSessionFileChunksRepository: chunks, uploadSessionsRepository } =
            app.diContainer.cradle;
        const other = await uploadSessionsRepository.insert(
            { applicationId: session.applicationId },
            createUploadSession({
                id: randomUUID(),
                applicationId: session.applicationId.value,
                workspaceId: session.workspaceId.value,
                name: 'another-file',
            })
        );
        const first = createIntegrationUploadPart(session.id.value, 1, 0n, 5n);
        const sameOffset = createIntegrationUploadPart(other.id.value, 1, 0n, 5n);
        const otherOffset = createIntegrationUploadPart(other.id.value, 2, 5n, 10n);
        await chunks.insertMany([first, sameOffset, otherOffset]);

        // ACT
        const actual = chunks.findByPartOffset(session.id, first.initialByte);

        // ASSERT
        await expect(actual).resolves.toEqual(first);
        await expect(chunks.findByPartOffset(other.id, first.initialByte)).resolves.toEqual(
            sameOffset
        );
        await expect(
            chunks.findByPartOffset(session.id, otherOffset.initialByte)
        ).resolves.toBeNull();
        await expect(
            chunks.findByPartOffset(SessionId.from(randomUUID()), first.initialByte)
        ).resolves.toBeNull();
    });

    test.each(['commit', 'rollback'] as const)(
        'reads its own uncommitted insert and respects the transaction outcome on %s',
        async (outcome) => {
            // ARRANGE
            const { app, session } = integrationFixture();
            const { dbTransaction, uploadSessionFileChunksRepository: chunks } =
                app.diContainer.cradle;
            const chunk = createIntegrationUploadPart(session.id.value, 1, 0n, 3n);

            // ACT
            const result = await dbTransaction.execute(
                async ({ uploadSessionFileChunksRepository }) => {
                    await uploadSessionFileChunksRepository.insert(session.id, chunk);

                    await expect(
                        uploadSessionFileChunksRepository.findByPartOffset(
                            session.id,
                            chunk.initialByte
                        )
                    ).resolves.toEqual(chunk);
                    await expect(
                        chunks.findByPartOffset(session.id, chunk.initialByte)
                    ).resolves.toBeNull();

                    return outcome === 'commit' ? success(null) : failure('rollback');
                }
            );

            // ASSERT
            expect(result.ok).toBe(outcome === 'commit');
            await expect(chunks.findByPartOffset(session.id, chunk.initialByte)).resolves.toEqual(
                outcome === 'commit' ? chunk : null
            );
        }
    );

    test('reads uncommitted progress without exposing it outside the transaction and restores it on rollback', async () => {
        // ARRANGE
        const { app, session } = integrationFixture();
        const { dbTransaction, uploadSessionFileChunksRepository: chunks } = app.diContainer.cradle;
        const original = createIntegrationUploadPart(session.id.value, 1, 0n, 3n);
        await chunks.insert(session.id, original);
        // Retain the persisted identity while changing only the progress fields.
        const progress = createUploadSessionFileChunk({
            id: original.id.value,
            uploadId: session.id.value,
            initialByte: original.initialByte.value,
            lastByte: original.lastByte.value,
            objectId: original.objectId.value,
        });
        progress.complete(app.diContainer.cradle.utcDateService);

        // ACT
        await dbTransaction.execute(async ({ uploadSessionFileChunksRepository }) => {
            await uploadSessionFileChunksRepository.update(session.id, progress);

            await expect(
                uploadSessionFileChunksRepository.findByPartOffset(session.id, original.initialByte)
            ).resolves.toEqual(progress);
            await expect(
                chunks.findByPartOffset(session.id, original.initialByte)
            ).resolves.toEqual(original);
            return failure('rollback');
        });

        // ASSERT
        await expect(chunks.findByPartOffset(session.id, original.initialByte)).resolves.toEqual(
            original
        );
    });
});
