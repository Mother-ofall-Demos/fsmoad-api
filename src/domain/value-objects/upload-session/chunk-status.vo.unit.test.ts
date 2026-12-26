import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import type { UploadSessionChunkStatus } from '../../types/upload-session/file-chunk-status.types.ts';
import { FileChunkStatus } from './chunk-status.vo.ts';

describe('FileChunkStatus', () => {
    test.each(['created', 'uploading', 'completed', 'aborted', 'failed'] as const)(
        'accepts the %s status',
        (value) => {
            // ARRANGE
            // ACT
            const actual = FileChunkStatus.isValid(value);

            // ASSERT
            expect(actual).toBe(true);
            expect(FileChunkStatus.from(value).value).toBe(value);
        }
    );

    test.each(['', 'CREATED', 'committing', 'expired'])(
        'rejects an unsupported status (%j)',
        (value) => {
            // ARRANGE
            // ACT
            const actual = FileChunkStatus.isValid(value);

            // ASSERT
            expect(actual).toBe(false);
            expect(() => FileChunkStatus.from(value as UploadSessionChunkStatus)).toThrow(
                DomainError
            );
        }
    );
});
