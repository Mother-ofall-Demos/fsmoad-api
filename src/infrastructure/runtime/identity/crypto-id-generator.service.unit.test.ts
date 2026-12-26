import { describe, expect, test } from 'vitest';

import { Id } from '../../../domain/value-objects/id.vo.ts';
import { CryptoIdGeneratorService } from './crypto-id-generator.service.ts';

describe('CryptoIdGeneratorService', () => {
    test('returns fresh valid UUIDs', () => {
        // ARRANGE
        const service = new CryptoIdGeneratorService();
        const first = service.generate();
        const second = service.generate();
        // ACT
        const actual = Id.isValid(first);

        // ASSERT
        expect(actual).toBe(true);
        expect(Id.isValid(second)).toBe(true);
        expect(second).not.toBe(first);
    });
});
