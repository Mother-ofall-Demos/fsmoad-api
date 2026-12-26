import { describe, expect, test } from 'vitest';

import { DomainError } from '../errors/domain.error.ts';
import { IdSchema } from '../schemas/id.schema.ts';
import { Id } from './id.vo.ts';

describe('id.vo', () => {
    class FileId extends Id {}

    class UploadId extends Id {}

    test('identity rehydration canonicalizes UUIDs and preserves the concrete identity type', () => {
        // ARRANGE
        const uuid = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';
        // ACT
        const generated = FileId.generate({ generate: () => uuid.toUpperCase() });
        // ASSERT
        expect(generated).toBeInstanceOf(FileId);
        expect(generated.value).toBe(uuid);
        expect(generated.equals(FileId.from(uuid))).toBe(true);
        expect(generated.equals(UploadId.from(uuid))).toBe(false);
        expect(IdSchema.parse(uuid.toUpperCase())).toBe(uuid);
        for (const value of [`${uuid}\n`, 'not-a-uuid', '../outside', '']) {
            expect(Id.isValid(value)).toBe(false);
            expect(() => FileId.from(value)).toThrow(DomainError);
        }
        expect(() => FileId.generate({ generate: () => '../outside' })).toThrow(DomainError);
    });
});
