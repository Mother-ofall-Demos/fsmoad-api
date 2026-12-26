import { describe, expect, test } from 'vitest';

import { NameGeneratorService } from '../../infrastructure/runtime/naming/name-generator.service.ts';
import { DomainError } from '../errors/domain.error.ts';
import { Name } from './name.vo.ts';

describe('name.vo', () => {
    class FileName extends Name {}
    class WorkspaceName extends Name {}

    test('generates and rehydrates the concrete name type', () => {
        // ARRANGE
        const generator = new NameGeneratorService();
        // ACT
        const generated = FileName.generate('Café Name 42', generator);
        // ASSERT
        expect(generated).toBeInstanceOf(FileName);
        expect(generated.value).toBe('cafe-name-42');
        expect(generated.equals(FileName.from('cafe-name-42'))).toBe(true);
        expect(generated.equals(WorkspaceName.from('cafe-name-42'))).toBe(false);
        expect(Name.isValid('cafe-name-42')).toBe(true);
    });

    test('rejects invalid values from callers and generators', () => {
        // ARRANGE
        // ACT
        // ASSERT
        for (const value of ['', 'Name', '-name', 'name--part', 'café']) {
            expect(Name.isValid(value)).toBe(false);
            expect(() => FileName.from(value)).toThrow(DomainError);
        }
        expect(() => FileName.generate('🎉', new NameGeneratorService())).toThrow();
    });
});
