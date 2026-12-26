import { describe, expect, test } from 'vitest';

import { NameGeneratorService } from '../../../infrastructure/runtime/naming/name-generator.service.ts';
import { DomainError } from '../../errors/domain.error.ts';
import { Name as BaseName } from '../name.vo.ts';
import { Name } from './name.vo.ts';

describe('Workspace Name', () => {
    test('generates and rehydrates names as workspace value objects', () => {
        // ARRANGE
        const generator = new NameGeneratorService();
        // ACT
        const name = Name.generate('My Workspace 42', generator);
        // ASSERT
        expect(name).toBeInstanceOf(Name);
        expect(name.value).toBe('my-workspace-42');
        expect(Name.isValid(name.value)).toBe(true);
        expect(name.equals(Name.from(name.value))).toBe(true);
        expect(name.equals(Name.from('other'))).toBe(false);
        expect(name.equals(BaseName.from(name.value))).toBe(false);
    });

    test.each(['', 'My Workspace', '-workspace', 'workspace--name'])(
        'rejects invalid names: %s',
        (value) => {
            // ARRANGE
            // ACT
            const actual = Name.isValid(value);

            // ASSERT
            expect(actual).toBe(false);
            expect(() => Name.from(value)).toThrow(DomainError);
        }
    );
    test.each(['', '🎉', '---'])('rejects a title with no usable generated value (%j)', (title) => {
        // ARRANGE
        const generator = new NameGeneratorService();

        // ACT
        const act = () => Name.generate(title, generator);

        // ASSERT
        expect(act).toThrow();
    });
});
