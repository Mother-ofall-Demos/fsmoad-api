import { describe, expect, test } from 'vitest';

import { createGetWorkspaceNameExistsFixture } from '../../../../../test/helpers/fixtures/workspaces/handlers.helper.ts';
import { DomainError } from '../../../../domain/errors/domain.error.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/workspaces.responses.ts';

describe('GetWorkspaceNameExistsHandler', () => {
    test.each([true, false])('returns exists: %s within the application scope', async (exists) => {
        // ARRANGE
        const { workspacesRepository, handler, command } = createGetWorkspaceNameExistsFixture();
        workspacesRepository.existsByName.mockResolvedValue(exists);
        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(success({ exists }));
    });

    test('returns application not found without looking up workspaces', async () => {
        // ARRANGE
        const { applicationsRepository, handler, command } = createGetWorkspaceNameExistsFixture();
        applicationsRepository.findById.mockResolvedValue(null);
        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(APPLICATION_NOT_FOUND));
    });

    test.each(['applicationId', 'name'] as const)(
        'rejects invalid %s before querying',
        async (field) => {
            // ARRANGE
            const { handler, command } = createGetWorkspaceNameExistsFixture();
            // ACT
            const actual = handler.execute({ ...command, [field]: '' });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);
        }
    );

    test.each(['application', 'name'] as const)('propagates %s lookup errors', async (source) => {
        // ARRANGE
        const { applicationsRepository, workspacesRepository, handler, command } =
            createGetWorkspaceNameExistsFixture();
        const error = new Error('database unavailable');
        if (source === 'application') applicationsRepository.findById.mockRejectedValue(error);
        else workspacesRepository.existsByName.mockRejectedValue(error);
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
