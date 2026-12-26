import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../test/helpers/factories/application.helper.ts';
import { hasApplicationCapacity } from './has-application-capacity.ts';

describe('hasApplicationCapacity', () => {
    test.each([
        ['below quota', '100', '10', '20', 69n, true],
        ['exactly at quota', '100', '10', '20', 70n, true],
        ['above quota', '100', '10', '20', 71n, false],
        ['fully reserved quota', '100', '0', '100', 1n, false],
        ['empty application with zero quota', '0', '0', '0', 0n, true],
        ['nonempty upload with zero quota', '0', '0', '0', 1n, false],
        ['existing usage above quota', '100', '101', '0', 0n, false],
        ['exact large bigint quota', '9007199254740993', '9007199254740991', '1', 1n, true],
        ['exceeded large bigint quota', '9007199254740993', '9007199254740991', '1', 2n, false],
    ] as const)(
        'checks capacity for %s',
        (_description, quotaBytes, usedBytes, reservedBytes, sizeBytes, expected) => {
            // ARRANGE
            const application = createApplication({ quotaBytes, usedBytes, reservedBytes });

            // ACT
            const actual = hasApplicationCapacity(application, sizeBytes);

            // ASSERT
            expect(actual).toBe(expected);
        }
    );
});
