import { describe, expect, test } from 'vitest';

import { SlugGeneratorService } from '../../../infrastructure/runtime/naming/slug-generator.service.ts';
import { DomainError } from '../../errors/domain.error.ts';
import { Slug as BaseSlug } from '../slug.vo.ts';
import { Slug } from './slug.vo.ts';

describe('Workspace Slug', () => {
    test('applies the routing limit only to new slugs', () => {
        // ARRANGE
        const slug = 's'.repeat(301);

        // ACT
        const stored = Slug.from(slug);

        // ASSERT
        expect(stored.value).toBe(slug);
        expect(() => Slug.forWrite(slug)).toThrow(DomainError);
        expect(Slug.forWrite(slug.slice(1)).value).toHaveLength(300);
    });

    test('generates and rehydrates slugs as workspace value objects', () => {
        // ARRANGE
        const generator = new SlugGeneratorService();
        // ACT
        const slug = Slug.generate('My Workspace 42', generator);
        // ASSERT
        expect(slug).toBeInstanceOf(Slug);
        expect(slug.value).toBe('my-workspace-42');
        expect(Slug.isValid(slug.value)).toBe(true);
        expect(slug.equals(Slug.from(slug.value))).toBe(true);
        expect(slug.equals(Slug.from('other'))).toBe(false);
        expect(slug.equals(BaseSlug.from(slug.value))).toBe(false);
    });

    test.each(['', 'My Workspace', '-workspace', 'workspace--slug'])(
        'rejects invalid slugs: %s',
        (value) => {
            // ARRANGE
            // ACT
            const actual = Slug.isValid(value);

            // ASSERT
            expect(actual).toBe(false);
            expect(() => Slug.from(value)).toThrow(DomainError);
        }
    );
    test.each(['', '🎉', '---'])('rejects a title with no usable generated value (%j)', (title) => {
        // ARRANGE
        const generator = new SlugGeneratorService();

        // ACT
        const act = () => Slug.generate(title, generator);

        // ASSERT
        expect(act).toThrow();
    });
});
