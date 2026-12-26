import { describe, expect, test } from 'vitest';

import { NameGeneratorService } from '../../../infrastructure/runtime/naming/name-generator.service.ts';
import { DomainError } from '../../errors/domain.error.ts';
import { Name as WorkspaceName } from '../workspace/name.vo.ts';
import { Name } from './name.vo.ts';

describe('File Name', () => {
    test('generates and rehydrates file names', () => {
        // ARRANGE
        const generator = new NameGeneratorService();
        // ACT
        const name = Name.generate('My File 42', generator);
        // ASSERT
        expect(name).toBeInstanceOf(Name);
        expect(name.value).toBe('my-file-42');
        expect(Name.isValid(name.value)).toBe(true);
        expect(name.equals(Name.from(name.value))).toBe(true);
        expect(name.equals(WorkspaceName.from(name.value))).toBe(false);
    });

    test.each(['', 'My File', '-file', 'file--name'])('rejects invalid names: %j', (value) => {
        // ARRANGE
        // ACT
        const actual = Name.isValid(value);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => Name.from(value)).toThrow(DomainError);
    });
    test.each(['', '🎉', '---'])('rejects a title with no usable generated value (%j)', (title) => {
        // ARRANGE
        const generator = new NameGeneratorService();

        // ACT
        const act = () => Name.generate(title, generator);

        // ASSERT
        expect(act).toThrow();
    });
});
