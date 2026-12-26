import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import type { UploadSessionStatus as UploadSessionStatusValue } from '../../types/upload-session/session-status.types.ts';
import { UploadSessionStatus } from './session-status.vo.ts';

describe('UploadSessionStatus', () => {
    test.each([
        'created',
        'uploading',
        'committing',
        'completed',
        'aborted',
        'expired',
        'failed',
    ] as const)('accepts the %s status', (value) => {
        // ARRANGE
        // ACT
        const actual = UploadSessionStatus.isValid(value);

        // ASSERT
        expect(actual).toBe(true);
        expect(UploadSessionStatus.from(value).value).toBe(value);
    });

    test.each(['', 'CREATED', 'unknown'])('rejects an unsupported status (%j)', (value) => {
        // ARRANGE
        // ACT
        const actual = UploadSessionStatus.isValid(value);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => UploadSessionStatus.from(value as UploadSessionStatusValue)).toThrow(
            DomainError
        );
    });
});
