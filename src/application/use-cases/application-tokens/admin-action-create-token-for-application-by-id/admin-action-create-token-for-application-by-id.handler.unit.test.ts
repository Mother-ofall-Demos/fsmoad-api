import { describe, expect, test } from 'vitest';

import { createApplicationToken } from '../../../../../test/helpers/factories/application-token.helper.ts';
import {
    applicationId,
    createAdminActionCreateTokenForApplicationByIdFixture,
    createdAt,
    tokenId,
} from '../../../../../test/helpers/fixtures/application-tokens/admin-action-create-token-for-application-by-id.helper.ts';
import { ApplicationToken } from '../../../../domain/entities/application/application-token.entity.ts';
import {
    ApplicationTokenAlreadyExistsError,
    ApplicationTokenKeyPrefixAlreadyExistsError,
} from '../../../../domain/errors/application-token.errors.ts';
import { EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id } from '../../../../domain/value-objects/application/id.vo.ts';
import { toApplicationDTO } from '../../../dtos/application/application.dto.ts';
import {
    APPLICATION_NOT_FOUND,
    APPLICATION_SUSPENDED,
} from '../../../responses/applications.responses.ts';
import { AdminActionCreateTokenForApplicationByIdHandler } from './admin-action-create-token-for-application-by-id.handler.ts';

const command = { applicationId, token: { name: 'Deployment token' } };

describe('AdminActionCreateTokenForApplicationByIdHandler', () => {
    test.each([undefined, null, new Date('2027-01-01T10:00:00Z'), '2027-01-01T12:00:00+02:00'])(
        'locks the parent and commits only metadata before returning the credential (expiry %s)',
        async (expiresAt) => {
            // ARRANGE
            const { handler, application, events, generated, applicationTokensRepository } =
                createAdminActionCreateTokenForApplicationByIdFixture();
            const expectedExpiry = expiresAt == null ? null : new Date(expiresAt).toISOString();

            // ACT
            const actual = await handler.execute({
                applicationId: applicationId.toUpperCase(),
                token: { ...command.token, expiresAt },
            });

            // ASSERT
            expect(actual).toEqual(
                success({
                    token: generated.token,
                    details: {
                        id: tokenId,
                        application: toApplicationDTO(application),
                        name: command.token.name,
                        keyPrefix: generated.keyPrefix,
                        expiresAt: expectedExpiry,
                        revokedAt: null,
                        lastUsedAt: null,
                        createdAt: createdAt.toISOString(),
                    },
                })
            );
            expect(events).toEqual(['begin', 'lock', 'generate', 'insert', 'commit']);

            expect(applicationTokensRepository.insert).toHaveBeenCalledExactlyOnceWith(
                Id.from(applicationId),
                expect.any(ApplicationToken)
            );
            const stored = applicationTokensRepository.insert.mock.calls[0]![1];
            expect(stored).toMatchObject({
                applicationId: {
                    value: applicationId,
                },
                application: null,
                keyHash: {
                    value: generated.keyHash,
                },
            });

            expect(stored.expiresAt?.toISOString() ?? null).toBe(expectedExpiry);
            expect(stored).not.toHaveProperty('token');
            expect(stored).not.toHaveProperty('keySecret');
        }
    );

    test('returns the persisted metadata rather than the original in-memory token', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository } =
            createAdminActionCreateTokenForApplicationByIdFixture();
        applicationTokensRepository.insert.mockResolvedValueOnce(
            createApplicationToken({
                id: tokenId,
                applicationId,
                name: 'Persisted name',
                expiresAt: null,
                createdAt,
            })
        );
        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toMatchObject({
            ok: true,
            value: { details: { name: 'Persisted name', expiresAt: null } },
        });
    });

    test.each(['missing', 'deleted', 'suspended'] as const)(
        'rolls back a %s application without generating or persisting a token',
        async (state) => {
            // ARRANGE
            const { handler, applicationsRepository, applicationTokensRepository, events } =
                createAdminActionCreateTokenForApplicationByIdFixture(
                    state === 'missing' ? 'active' : state
                );
            if (state === 'missing')
                applicationsRepository.findByIdForUpdate.mockResolvedValueOnce(null);

            // ACT
            const actual = await handler.execute(command);

            // ASSERT
            expect(actual).toEqual(
                failure(state === 'suspended' ? APPLICATION_SUSPENDED : APPLICATION_NOT_FOUND)
            );
            expect(events.at(-1)).toBe('rollback');

            expect(applicationTokensRepository.insert).not.toHaveBeenCalled();
        }
    );

    test.each(['', 'not-a-uuid'])(
        'rejects an invalid application ID before opening a transaction (%j)',
        async (invalidId) => {
            // ARRANGE
            const { handler, events } = createAdminActionCreateTokenForApplicationByIdFixture();
            // ACT
            const actual = handler.execute({ ...command, applicationId: invalidId });

            // ASSERT
            await expect(actual).rejects.toThrow();
            expect(events).toEqual([]);
        }
    );

    test.each([
        { name: '' },
        { name: 'Token', expiresAt: '' },
        { name: 'Token', expiresAt: 'invalid' },
        { name: 'Token', expiresAt: '2027-02-30T10:00:00Z' },
        { name: 'Token', expiresAt: new Date('invalid') },
    ])('rejects invalid token input before opening a transaction (%o)', async (token) => {
        // ARRANGE
        const { handler, events } = createAdminActionCreateTokenForApplicationByIdFixture();
        // ACT
        const actual = handler.execute({ applicationId, token });

        // ASSERT
        await expect(actual).rejects.toThrow();
        expect(events).toEqual([]);
    });

    test('snapshots a Date before the caller can mutate it while the transaction opens', async () => {
        // ARRANGE
        const { dependencies, dbTransaction, applicationTokensRepository } =
            createAdminActionCreateTokenForApplicationByIdFixture();
        const expiresAt = new Date('2027-01-01T10:00:00Z');
        const handler = new AdminActionCreateTokenForApplicationByIdHandler({
            dbTransaction: {
                execute(operation) {
                    expiresAt.setTime(0);
                    return dbTransaction.execute(() => operation(dependencies));
                },
            },
        });

        await handler.execute({ applicationId, token: { ...command.token, expiresAt } });

        // ACT
        const actual =
            applicationTokensRepository.insert.mock.calls[0]![1].expiresAt?.toISOString();

        // ASSERT
        expect(actual).toBe('2027-01-01T10:00:00.000Z');
        expect(expiresAt.getTime()).toBe(0);
    });

    test('rolls back a foreign-key failure and returns application-not-found', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository, events } =
            createAdminActionCreateTokenForApplicationByIdFixture();
        applicationTokensRepository.insert.mockRejectedValueOnce(
            new EntityNotFoundError('Application', applicationId)
        );
        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(APPLICATION_NOT_FOUND));
        expect(events.at(-1)).toBe('rollback');
    });

    test.each([
        new Error('Database unavailable'),
        new ApplicationTokenAlreadyExistsError(),
        new ApplicationTokenKeyPrefixAlreadyExistsError(),
    ])(
        'rolls back insertion failures without retrying or exposing a secret (%s)',
        async (error) => {
            // ARRANGE
            const { handler, applicationTokensRepository, events } =
                createAdminActionCreateTokenForApplicationByIdFixture();
            applicationTokensRepository.insert.mockRejectedValueOnce(error);
            // ACT
            const actual = handler.execute(command);

            // ASSERT
            await expect(actual).rejects.toBe(error);
            expect(events.at(-1)).toBe('rollback');
            expect(applicationTokensRepository.insert).toHaveBeenCalledTimes(1);
            expect(applicationTokensRepository.updateName).not.toHaveBeenCalled();
            expect(applicationTokensRepository.revoke).not.toHaveBeenCalled();
        }
    );

    test('rolls back lookup failures before generating credentials', async () => {
        // ARRANGE
        const { handler, applicationsRepository, events } =
            createAdminActionCreateTokenForApplicationByIdFixture();
        const error = new Error('Lookup failed');
        applicationsRepository.findByIdForUpdate.mockRejectedValueOnce(error);
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);

        expect(events).toEqual(['begin', 'rollback']);
    });

    test.each(['token generation', 'ID generation', 'clock'] as const)(
        'rolls back %s failures without inserting',
        async (operation) => {
            // ARRANGE
            const {
                handler,
                applicationTokenService,
                idGenerator,
                utcDateService,
                applicationTokensRepository,
                events,
            } = createAdminActionCreateTokenForApplicationByIdFixture();
            const error = new Error('Dependency failed');
            const mocks = {
                'token generation': applicationTokenService.generate,
                'ID generation': idGenerator.generate,
                clock: utcDateService.now,
            };
            const mock = mocks[operation];
            mock.mockImplementationOnce(() => {
                throw error;
            });
            // ACT
            const actual = handler.execute(command);

            // ASSERT
            await expect(actual).rejects.toBe(error);
            expect(events.at(-1)).toBe('rollback');
            expect(applicationTokensRepository.insert).not.toHaveBeenCalled();
        }
    );

    test('keeps DTO projection inside the transaction so projection errors roll back the insert', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository, events } =
            createAdminActionCreateTokenForApplicationByIdFixture();
        applicationTokensRepository.insert.mockResolvedValueOnce(
            createApplicationToken({ createdAt: new Date('invalid') })
        );
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(RangeError);
        expect(events.at(-1)).toBe('rollback');
    });

    test('propagates a commit failure instead of returning the generated credential', async () => {
        // ARRANGE
        const { dependencies, applicationTokensRepository } =
            createAdminActionCreateTokenForApplicationByIdFixture();
        const error = new Error('Commit failed');
        const handler = new AdminActionCreateTokenForApplicationByIdHandler({
            dbTransaction: {
                async execute(operation) {
                    await operation(dependencies);
                    throw error;
                },
            },
        });
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(applicationTokensRepository.insert).toHaveBeenCalledTimes(1);
    });
});
