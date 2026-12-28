import { describe, expect, test } from 'vitest';
import { ZodError } from 'zod';

import { SlugSchema } from '../../../domain/schemas/slug.schema.ts';
import { SlugGeneratorService } from './slug-generator.service.ts';

describe('SlugGeneratorService', () => {
    const service = new SlugGeneratorService();

    test('bounds a transliterated title and removes a trailing hyphen at the cut', () => {
        // ARRANGE
        const title = '中文'.repeat(60);

        // ACT
        const slug = service.generate(title);

        // ASSERT
        expect(slug).toBe('zhong-wen-'.repeat(30).slice(0, -1));
    });

    test.each([
        ['Café & Crème 2026', 'cafe-creme-2026'],
        ['Καλημέρα κόσμε', 'kalimera-kosme'],
        ['  one---TWO__three! ', 'one-two-three'],
        ['中文', 'zhong-wen'],
    ])('generates a valid slug from %s', (input, expected) => {
        // ARRANGE
        // ACT
        const slug = service.generate(input);

        // ASSERT
        expect(slug).toBe(expected);
        expect(SlugSchema.safeParse(slug).success).toBe(true);
    });

    test.each(['', '  ', '---', '😀'])('rejects input that cannot produce a slug: %s', (input) => {
        // ARRANGE
        // ACT
        const act = service.generate.bind(service, input);

        // ASSERT
        expect(act).toThrow(ZodError);
    });
});
