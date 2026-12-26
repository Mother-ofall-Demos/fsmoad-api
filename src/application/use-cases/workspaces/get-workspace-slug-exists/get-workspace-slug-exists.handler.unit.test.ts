import { describe, expect, test } from 'vitest';

import { createGetWorkspaceSlugExistsFixture } from '../../../../../test/helpers/fixtures/workspaces/handlers.helper.ts';
import { DomainError } from '../../../../domain/errors/domain.error.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/workspaces.responses.ts';

describe('GetWorkspaceSlugExistsHandler', () => {
    test.each([true, false])('returns exists: %s within the application scope', async (exists) => {
        // ARRANGE
        const { workspacesRepository, handler, command } = createGetWorkspaceSlugExistsFixture();
        workspacesRepository.existsBySlug.mockResolvedValue(exists);
        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(success({ exists }));
    });

    test('returns application not found without looking up workspaces', async () => {
        // ARRANGE
        const { applicationsRepository, handler, command } = createGetWorkspaceSlugExistsFixture();
        applicationsRepository.findById.mockResolvedValue(null);
        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(APPLICATION_NOT_FOUND));
    });

    test.each(['applicationId', 'slug'] as const)(
        'rejects invalid %s before querying',
        async (field) => {
            // ARRANGE
            const { handler, command } = createGetWorkspaceSlugExistsFixture();
            // ACT
            const actual = handler.execute({ ...command, [field]: '' });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);
        }
    );

    test.each(['application', 'slug'] as const)('propagates %s lookup errors', async (source) => {
        // ARRANGE
        const { applicationsRepository, workspacesRepository, handler, command } =
            createGetWorkspaceSlugExistsFixture();
        const error = new Error('database unavailable');
        if (source === 'application') applicationsRepository.findById.mockRejectedValue(error);
        else workspacesRepository.existsBySlug.mockRejectedValue(error);
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
