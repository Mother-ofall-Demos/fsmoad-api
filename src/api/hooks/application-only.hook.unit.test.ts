import { describe, expect, test } from 'vitest';

import { createApplicationOnlyFixture } from '../../../test/helpers/http/hooks/authorization.helper.ts';
import { AUTHENTICATION_ADMIN_IDENTITY } from '../../domain/constants/authentication.constants.ts';

const applicationId = '8b376e46-c2fc-4f75-a224-5e11f8cf0101';

describe('application-only.hook', () => {
    test('allows a verified application identity regardless of client claims', async () => {
        // ARRANGE
        const { invoke, forbidden } = createApplicationOnlyFixture(
            applicationId,
            AUTHENTICATION_ADMIN_IDENTITY
        );

        // ACT
        const actual = invoke();

        // ASSERT
        await expect(actual).resolves.toBeUndefined();
        expect(forbidden).not.toHaveBeenCalled();
    });

    test('rejects the administrator identity even when the client claims an application', async () => {
        // ARRANGE
        const { invoke, error, forbidden } = createApplicationOnlyFixture(
            AUTHENTICATION_ADMIN_IDENTITY,
            applicationId
        );

        // ACT
        const actual = invoke();

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(forbidden).toHaveBeenCalledExactlyOnceWith(
            'Admin identity is not allowed for this operation. No application identified for this request.'
        );
    });
});
