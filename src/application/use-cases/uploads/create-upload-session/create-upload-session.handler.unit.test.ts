import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import {
    createUploadSessionData,
    createUploadSessionHandlerFixture,
} from '../../../../../test/helpers/fixtures/uploads/create-upload-session.helper.ts';
import { FileNameAlreadyExistsError } from '../../../../domain/errors/file.errors.ts';
import { failure } from '../../../../domain/shared/result.shared.ts';
import { ReservedBytes } from '../../../../domain/value-objects/application/reserved-bytes.vo.ts';
import type { CreateUploadSessionCommand } from './create-upload-session.command.ts';
import {
    APPLICATION_NOT_FOUND,
    FILE_NAME_ALREADY_EXISTS,
    NOT_MUCH_QUOTA_TO_BE_RESERVED,
    UNSUPPORTED_FILE_TYPE,
    WORKSPACE_NOT_FOUND,
} from './create-upload-session.result.ts';

describe('CreateUploadSessionHandler', () => {
    const { application, workspace } = createUploadSessionData();
    const sessionId = '550e8400-e29b-41d4-a716-000000000000';
    const command: CreateUploadSessionCommand = {
        applicationId: application.id.value,
        workspaceId: workspace.id.value,
        name: 'upload',
        namespace: 'documents',
        mimeType: 'APPLICATION/PDF',
        totalSizeBytes: 23_068_672n,
        metadata: { owner: 'alice' },
        autoConfigName: false,
    };

    test('persists the session and every chunk, adds to the locked reservation total, and returns the DTO', async () => {
        // ARRANGE
        const {
            handler,
            applicationsRepository,
            transactionApplicationsRepository,
            uploadSessionsRepository,
            uploadSessionFileChunksRepository,
            events,
        } = createUploadSessionHandlerFixture();
        transactionApplicationsRepository.findByIdForUpdate.mockResolvedValue(
            createApplication({ quotaBytes: 100_000_000n, usedBytes: 10n, reservedBytes: 200n })
        );

        // ACT
        const result = await handler.execute(command);

        // ASSERT
        expect(result).toMatchObject({
            ok: true,
            value: {
                id: sessionId,
                workspace: null,
                name: command.name,
                namespace: command.namespace,
                mimeType: 'application/pdf',
                extension: 'pdf',
                totalSizeBytes: '23068672',
                metadata: command.metadata,
                status: 'created',
                fileChunks: [
                    { partSign: 1, initialByte: '0', lastByte: '5242880' },
                    { partSign: 2, initialByte: '5242880', lastByte: '10485760' },
                    { partSign: 3, initialByte: '10485760', lastByte: '15728640' },
                    { partSign: 4, initialByte: '15728640', lastByte: '20971520' },
                    { partSign: 5, initialByte: '20971520', lastByte: '23068672' },
                ],
            },
        });

        expect(uploadSessionsRepository.insert).toHaveBeenCalledOnce();
        const [scope, upload] = uploadSessionsRepository.insert.mock.calls[0]!;
        expect(scope).toEqual({ applicationId: application.id, workspaceId: upload.workspaceId });
        expect(upload.id.value).toBe(sessionId);
        expect(uploadSessionFileChunksRepository.insertMany).toHaveBeenCalledExactlyOnceWith(
            upload.fileChunks
        );
        expect(uploadSessionFileChunksRepository.insert).not.toHaveBeenCalled();

        expect(uploadSessionsRepository.insert).toHaveBeenCalledBefore(
            uploadSessionFileChunksRepository.insertMany
        );
        expect(uploadSessionFileChunksRepository.insertMany).toHaveBeenCalledBefore(
            transactionApplicationsRepository.updateReservedBytes
        );
        expect(
            transactionApplicationsRepository.updateReservedBytes
        ).toHaveBeenCalledExactlyOnceWith(application.id, ReservedBytes.from(23_068_872n));
        expect(transactionApplicationsRepository.updateUsedBytes).not.toHaveBeenCalled();

        expect(applicationsRepository.updateReservedBytes).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'commit']);
    });

    test('checks files and sessions again for every candidate before inserting', async () => {
        // ARRANGE
        const {
            handler,
            filesRepository,
            uploadSessionsRepository,
            digitsGenerator,
            transactionApplicationsRepository,
            events,
        } = createUploadSessionHandlerFixture();
        filesRepository.existsByName.mockResolvedValueOnce(true);
        uploadSessionsRepository.existsByName
            .mockResolvedValueOnce(false)
            .mockResolvedValueOnce(true);
        digitsGenerator.generate.mockReturnValueOnce('0123').mockReturnValueOnce('5678');

        // ACT
        const actual = await handler.execute({ ...command, autoConfigName: true });

        // ASSERT
        expect(actual).toMatchObject({
            ok: true,
            value: { name: 'upload-5678' },
        });
        for (const repository of [filesRepository, uploadSessionsRepository]) {
            expect(repository.existsByName.mock.calls.map((call) => call[2].value)).toEqual([
                'upload',
                'upload-0123',
                'upload-5678',
            ]);
            expect(transactionApplicationsRepository.findByIdForUpdate).toHaveBeenCalledBefore(
                repository.existsByName
            );
        }
        expect(uploadSessionsRepository.insert).toHaveBeenCalledOnce();
        expect(events).toEqual(['begin', 'commit']);
    });

    test.each(['files', 'sessions'])(
        'rejects an occupied name in %s without writing or reserving space',
        async (source) => {
            // ARRANGE
            const {
                handler,
                filesRepository,
                uploadSessionsRepository,
                uploadSessionFileChunksRepository,
                transactionApplicationsRepository,
                events,
            } = createUploadSessionHandlerFixture();
            const repository = source === 'files' ? filesRepository : uploadSessionsRepository;
            repository.existsByName.mockResolvedValueOnce(true);

            // ACT
            const actual = await handler.execute(command);

            // ASSERT
            expect(actual).toEqual(failure(FILE_NAME_ALREADY_EXISTS));
            expect(uploadSessionsRepository.insert).not.toHaveBeenCalled();
            expect(uploadSessionFileChunksRepository.insertMany).not.toHaveBeenCalled();
            expect(transactionApplicationsRepository.updateReservedBytes).not.toHaveBeenCalled();
            expect(events).toEqual(['begin', 'rollback']);
        }
    );

    test('keeps an available name when automatic name configuration is enabled', async () => {
        // ARRANGE
        const { handler, uploadSessionsRepository } = createUploadSessionHandlerFixture();

        // ACT
        const actual = await handler.execute({ ...command, autoConfigName: true });

        // ASSERT
        expect(actual).toMatchObject({
            ok: true,
            value: { name: command.name },
        });
        expect(uploadSessionsRepository.insert).toHaveBeenCalledOnce();
    });

    test('retries suffix collisions using the original name and reserves space only once', async () => {
        // ARRANGE
        const {
            handler,
            digitsGenerator,
            uploadSessionsRepository,
            uploadSessionFileChunksRepository,
            transactionApplicationsRepository,
            events,
        } = createUploadSessionHandlerFixture();
        digitsGenerator.generate.mockReturnValueOnce('0123').mockReturnValueOnce('5678');
        const attemptedNames: string[] = [];
        uploadSessionsRepository.insert.mockImplementation(async (_scope, upload) => {
            attemptedNames.push(upload.name.value);
            if (attemptedNames.length < 3) throw new FileNameAlreadyExistsError();
            return upload;
        });

        // ACT
        const result = await handler.execute({ ...command, autoConfigName: true });

        // ASSERT
        expect(result).toMatchObject({
            ok: true,
            value: {
                id: sessionId,
                name: 'upload-5678',
                metadata: command.metadata,
                totalSizeBytes: '23068672',
            },
        });
        expect(attemptedNames).toEqual(['upload', 'upload-0123', 'upload-5678']);
        expect(digitsGenerator.generate.mock.calls).toEqual([[4], [4]]);
        expect(
            uploadSessionsRepository.insert.mock.calls.every(
                ([, upload]) => upload.id.value === sessionId
            )
        ).toBe(true);
        expect(uploadSessionFileChunksRepository.insertMany).toHaveBeenCalledOnce();
        expect(uploadSessionFileChunksRepository.insertMany.mock.calls[0]![0]).toHaveLength(5);
        expect(
            transactionApplicationsRepository.updateReservedBytes
        ).toHaveBeenCalledExactlyOnceWith(application.id, ReservedBytes.from(23_068_692n));
        expect(events).toEqual(['begin', 'commit']);
    });

    test.each([false, true])(
        'returns a conflict without saving chunks or reserving space when name conflicts cannot be resolved (autoConfigName=%s)',
        async (autoConfigName) => {
            // ARRANGE
            const {
                handler,
                uploadSessionsRepository,
                uploadSessionFileChunksRepository,
                transactionApplicationsRepository,
                events,
            } = createUploadSessionHandlerFixture();
            uploadSessionsRepository.insert.mockRejectedValue(new FileNameAlreadyExistsError());

            // ACT
            const actual = await handler.execute({ ...command, autoConfigName });

            // ASSERT
            expect(actual).toEqual(failure(FILE_NAME_ALREADY_EXISTS));
            expect(uploadSessionsRepository.insert).toHaveBeenCalledTimes(autoConfigName ? 101 : 1);

            expect(uploadSessionFileChunksRepository.insertMany).not.toHaveBeenCalled();
            expect(transactionApplicationsRepository.updateReservedBytes).not.toHaveBeenCalled();
            expect(events).toEqual(['begin', 'rollback']);
        }
    );

    test.each([
        'file type',
        'application',
        'workspace',
        'application quota',
        'system quota',
    ] as const)('rejects an unavailable %s before starting a transaction', async (kind) => {
        // ARRANGE
        const { handler, applicationsRepository, workspacesRepository, diskSpaceService, events } =
            createUploadSessionHandlerFixture();
        if (kind === 'application') applicationsRepository.findById.mockResolvedValue(null);
        if (kind === 'workspace') workspacesRepository.findById.mockResolvedValue(null);
        if (kind === 'application quota') {
            applicationsRepository.findById.mockResolvedValue(
                createApplication({ quotaBytes: 0n })
            );
        }
        if (kind === 'system quota')
            diskSpaceService.getSpace.mockResolvedValue({
                usedBytes: 100_000_000n,
                availableBytes: 0n,
            });
        const reasons = {
            'file type': UNSUPPORTED_FILE_TYPE,
            application: APPLICATION_NOT_FOUND,
            workspace: WORKSPACE_NOT_FOUND,
            'application quota': NOT_MUCH_QUOTA_TO_BE_RESERVED,
            'system quota': NOT_MUCH_QUOTA_TO_BE_RESERVED,
        };

        // ACT
        const actual = await handler.execute({
            ...command,
            mimeType: kind === 'file type' ? 'application/x-unknown-fixture' : command.mimeType,
        });

        // ASSERT
        expect(actual).toEqual(failure(reasons[kind]));
        expect(events).toEqual([]);
    });

    test.each(['application', 'application quota'] as const)(
        'rolls back without writing if the %s becomes unavailable before persistence',
        async (kind) => {
            // ARRANGE
            const {
                handler,
                transactionApplicationsRepository,
                uploadSessionsRepository,
                uploadSessionFileChunksRepository,
                events,
            } = createUploadSessionHandlerFixture();
            transactionApplicationsRepository.findByIdForUpdate.mockResolvedValue(
                kind === 'application'
                    ? null
                    : createApplication({
                          quotaBytes: 100_000_000n,
                          reservedBytes: 100_000_000n - command.totalSizeBytes + 1n,
                      })
            );

            // ACT
            const actual = await handler.execute(command);

            // ASSERT
            expect(actual).toEqual(
                failure(
                    kind === 'application' ? APPLICATION_NOT_FOUND : NOT_MUCH_QUOTA_TO_BE_RESERVED
                )
            );
            expect(uploadSessionsRepository.insert).not.toHaveBeenCalled();
            expect(uploadSessionFileChunksRepository.insertMany).not.toHaveBeenCalled();
            expect(transactionApplicationsRepository.updateReservedBytes).not.toHaveBeenCalled();
            expect(events).toEqual(['begin', 'rollback']);
        }
    );

    test('allows a reservation that fills the remaining application quota exactly', async () => {
        // ARRANGE
        const { handler, transactionApplicationsRepository, events } =
            createUploadSessionHandlerFixture();
        transactionApplicationsRepository.findByIdForUpdate.mockResolvedValue(
            createApplication({
                quotaBytes: command.totalSizeBytes + 30n,
                usedBytes: 10n,
                reservedBytes: 20n,
            })
        );

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toMatchObject({ ok: true });
        expect(events).toEqual(['begin', 'commit']);
    });

    test.each(['session insert', 'bulk chunk insert', 'reservation update'] as const)(
        'rolls back and propagates a failed %s',
        async (stage) => {
            // ARRANGE
            const {
                handler,
                transactionApplicationsRepository,
                uploadSessionsRepository,
                uploadSessionFileChunksRepository,
                events,
            } = createUploadSessionHandlerFixture();
            const error = new Error(`${stage} failed`);
            if (stage === 'session insert')
                uploadSessionsRepository.insert.mockRejectedValueOnce(error);
            if (stage === 'bulk chunk insert') {
                uploadSessionFileChunksRepository.insertMany.mockRejectedValueOnce(error);
            }
            if (stage === 'reservation update') {
                transactionApplicationsRepository.updateReservedBytes.mockRejectedValueOnce(error);
            }

            // ACT
            const actual = handler.execute(command);

            // ASSERT
            await expect(actual).rejects.toBe(error);
            expect(events).toEqual(['begin', 'rollback']);
            if (stage === 'session insert') {
                expect(uploadSessionFileChunksRepository.insertMany).not.toHaveBeenCalled();
            }
            if (stage === 'bulk chunk insert') {
                expect(uploadSessionFileChunksRepository.insertMany).toHaveBeenCalledOnce();
            }
            if (stage !== 'reservation update') {
                expect(
                    transactionApplicationsRepository.updateReservedBytes
                ).not.toHaveBeenCalled();
            }
        }
    );

    test('persists a zero-byte session without chunks or an additional reservation', async () => {
        // ARRANGE
        const {
            handler,
            uploadSessionFileChunksRepository,
            transactionApplicationsRepository,
            events,
        } = createUploadSessionHandlerFixture();

        // ACT
        const actual = await handler.execute({ ...command, totalSizeBytes: 0n });

        // ASSERT
        expect(actual).toMatchObject({
            ok: true,
            value: { totalSizeBytes: '0', fileChunks: [] },
        });
        expect(uploadSessionFileChunksRepository.insertMany).toHaveBeenCalledExactlyOnceWith([]);
        expect(uploadSessionFileChunksRepository.insert).not.toHaveBeenCalled();
        expect(
            transactionApplicationsRepository.updateReservedBytes
        ).toHaveBeenCalledExactlyOnceWith(application.id, ReservedBytes.from(20n));
        expect(events).toEqual(['begin', 'commit']);
    });
});
