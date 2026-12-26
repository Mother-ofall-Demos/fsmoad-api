import { describe, expect, test } from 'vitest';

import { SlugGeneratorService } from '../../infrastructure/runtime/naming/slug-generator.service.ts';
import { DomainError } from '../errors/domain.error.ts';
import { Slug } from './slug.vo.ts';

describe('slug.vo', () => {
    class FileSlug extends Slug {}
    class WorkspaceSlug extends Slug {}

    test('generates and rehydrates the concrete slug type', () => {
        // ARRANGE
        const generator = new SlugGeneratorService();
        // ACT
        const generated = FileSlug.generate('Café Slug 42', generator);
        // ASSERT
        expect(generated).toBeInstanceOf(FileSlug);
        expect(generated.value).toBe('cafe-slug-42');
        expect(generated.equals(FileSlug.from('cafe-slug-42'))).toBe(true);
        expect(generated.equals(WorkspaceSlug.from('cafe-slug-42'))).toBe(false);
        expect(Slug.isValid('cafe-slug-42')).toBe(true);
    });

    test('rejects invalid values from callers and generators', () => {
        // ARRANGE
        // ACT
        // ASSERT
        for (const value of ['', 'Slug', '-slug', 'slug--part', 'café']) {
            expect(Slug.isValid(value)).toBe(false);
            expect(() => FileSlug.from(value)).toThrow(DomainError);
        }
        expect(() => FileSlug.generate('🎉', new SlugGeneratorService())).toThrow();
    });
});
