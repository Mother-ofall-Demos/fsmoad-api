import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { FilePublicationMetadata } from './file-publication-metadata.vo.ts';

describe('FilePublicationMetadata', () => {
    const properties = {
        fileId: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88',
        objectId: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc89',
        checksum: 'a'.repeat(64),
    };

    test('normalizes IDs and stores the publication metadata by value', () => {
        // ARRANGE
        const input = {
            ...properties,
            fileId: properties.fileId.toUpperCase(),
            objectId: properties.objectId.toUpperCase(),
        };
        // ACT
        const actual = FilePublicationMetadata.isValid(input);

        // ASSERT
        expect(actual).toBe(true);
        const metadata = FilePublicationMetadata.from(input);
        input.checksum = 'b'.repeat(64);

        expect(metadata.value).toEqual(properties);
        expect(Object.isFrozen(metadata.value)).toBe(true);
        expect(metadata.equals(FilePublicationMetadata.from(properties))).toBe(true);
    });

    test.each(['fileId', 'objectId', 'checksum'] as const)('rejects an invalid %s', (field) => {
        // ARRANGE
        const input = { ...properties, [field]: 'invalid' };
        // ACT
        const actual = FilePublicationMetadata.isValid(input);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => FilePublicationMetadata.from(input)).toThrow(DomainError);
    });

    test('represents absent metadata with a null value', () => {
        // ARRANGE
        // ACT
        const actual = FilePublicationMetadata.isValid(null);

        // ASSERT
        expect(actual).toBe(true);
        expect(FilePublicationMetadata.from(null).value).toBeNull();
    });
});
