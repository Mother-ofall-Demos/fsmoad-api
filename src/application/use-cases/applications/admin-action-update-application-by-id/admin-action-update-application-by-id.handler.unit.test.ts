import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import {
    applicationId,
    createAdminActionUpdateApplicationByIdFixture,
    updatedAt,
} from '../../../../../test/helpers/fixtures/applications/handlers.helper.ts';
import { DomainError, EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/applications.responses.ts';

const command = { applicationId, name: 'Renamed application' };

describe('AdminActionUpdateApplicationByIdHandler', () => {
    test.each(['active', 'suspended', 'deleted'] as const)(
        'renames a %s application while preserving its identity, status, and accounting',
        async (status) => {
            // ARRANGE
            const { handler, application, applicationsRepository } =
                createAdminActionUpdateApplicationByIdFixture({
                    status,
                    quotaBytes: 9_007_199_254_740_993n,
                    usedBytes: 1024n,
                    reservedBytes: 128n,
                });

            // ACT
            const actual = await handler.execute(command);

            // ASSERT
            expect(actual).toEqual(
                success({
                    id: applicationId,
                    name: 'Renamed application',
                    status,
                    quotaBytes: '9007199254740993',
                    usedBytes: '1024',
                    reservedBytes: '128',
                    createdAt: '2026-11-07T10:00:00.000Z',
                    updatedAt: '2026-11-14T10:00:00.000Z',
                })
            );

            expect(applicationsRepository.updateName).toHaveBeenCalledExactlyOnceWith(application);
        }
    );

    test('returns the persisted application so its latest accounting is reflected in the DTO', async () => {
        // ARRANGE
        const { handler, applicationsRepository } = createAdminActionUpdateApplicationByIdFixture();
        applicationsRepository.updateName.mockResolvedValueOnce(
            createApplication({
                id: applicationId,
                name: command.name,
                usedBytes: 2048n,
                reservedBytes: 256n,
                updatedAt,
            })
        );

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toMatchObject({
            ok: true,
            value: { name: command.name, usedBytes: '2048', reservedBytes: '256' },
        });
    });

    test('resolves an uppercase ID to the normalized application', async () => {
        // ARRANGE
        const { handler, applicationsRepository } = createAdminActionUpdateApplicationByIdFixture();
        const application = createApplication({ id: applicationId });
        applicationsRepository.findById.mockImplementation(async (id) =>
            id.value === applicationId ? application : null
        );

        // ACT
        const result = await handler.execute({
            ...command,
            applicationId: applicationId.toUpperCase(),
        });

        // ASSERT
        expect(result).toMatchObject({ ok: true, value: { id: applicationId } });
    });

    test('returns the expected failure without updating or reading the clock when no row exists', async () => {
        // ARRANGE
        const { handler, applicationsRepository } = createAdminActionUpdateApplicationByIdFixture();
        applicationsRepository.findById.mockResolvedValueOnce(null);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(APPLICATION_NOT_FOUND));
        expect(applicationsRepository.updateName).not.toHaveBeenCalled();
    });

    test('returns the expected failure when the application disappears before it is updated', async () => {
        // ARRANGE
        const { handler, application, applicationsRepository } =
            createAdminActionUpdateApplicationByIdFixture();
        applicationsRepository.updateName.mockRejectedValueOnce(
            new EntityNotFoundError('Application', applicationId)
        );

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(APPLICATION_NOT_FOUND));
        expect(applicationsRepository.updateName).toHaveBeenCalledExactlyOnceWith(application);
    });

    test.each(['', 'not-a-uuid'])(
        'rejects an invalid application ID before querying (%j)',
        async (invalidId) => {
            // ARRANGE
            const { handler, applicationsRepository } =
                createAdminActionUpdateApplicationByIdFixture();

            // ACT
            const actual = handler.execute({ ...command, applicationId: invalidId });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);

            expect(applicationsRepository.updateName).not.toHaveBeenCalled();
        }
    );

    test('rejects an empty name before changing the application or persisting it', async () => {
        // ARRANGE
        const { handler, application, applicationsRepository } =
            createAdminActionUpdateApplicationByIdFixture();

        // ACT
        const actual = handler.execute({ ...command, name: '' });

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(DomainError);

        expect(application.name.value).toBe('Example');
        expect(application.updatedAt.toISOString()).toBe('2026-11-07T10:00:00.000Z');
        expect(applicationsRepository.updateName).not.toHaveBeenCalled();
    });

    test.each(['findById', 'updateName'] as const)(
        'propagates unexpected %s failures',
        async (operation) => {
            // ARRANGE
            const { handler, applicationsRepository } =
                createAdminActionUpdateApplicationByIdFixture();
            const error = new Error('Database unavailable');
            applicationsRepository[operation].mockRejectedValueOnce(error);

            // ACT
            const actual = handler.execute(command);

            // ASSERT
            await expect(actual).rejects.toBe(error);
            if (operation === 'findById') {
                expect(applicationsRepository.updateName).not.toHaveBeenCalled();
            }
        }
    );

    test('propagates clock failures without persisting an update', async () => {
        // ARRANGE
        const { handler, applicationsRepository, utcDateService } =
            createAdminActionUpdateApplicationByIdFixture();
        const error = new Error('Clock unavailable');
        utcDateService.now.mockImplementationOnce(() => {
            throw error;
        });

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(applicationsRepository.updateName).not.toHaveBeenCalled();
    });
});
