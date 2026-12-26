import { describe, expect, test } from 'vitest';

import { createAdminOnlyFixture } from '../../../test/helpers/http/hooks/authorization.helper.ts';
import { AUTHENTICATION_ADMIN_IDENTITY } from '../../domain/constants/authentication.constants.ts';

describe('admin-only.hook', () => {
    test('allows the verified administrator identity', async () => {
        // ARRANGE
        const { invoke, forbidden } = createAdminOnlyFixture(AUTHENTICATION_ADMIN_IDENTITY);
        // ACT
        const actual = invoke();

        // ASSERT
        await expect(actual).resolves.toBeUndefined();
        expect(forbidden).not.toHaveBeenCalled();
    });

    test.for(['8b376e46-c2fc-4f75-a224-5e11f8cf0101', 'ADMIN', '', null, undefined])(
        'denies non-administrator or missing identities: %s',
        async (applicationId) => {
            // ARRANGE
            const { invoke, error, forbidden } = createAdminOnlyFixture(applicationId);
            // ACT
            const actual = invoke();

            // ASSERT
            await expect(actual).rejects.toBe(error);
            expect(forbidden).toHaveBeenCalledExactlyOnceWith();
        }
    );
});
