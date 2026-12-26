import type { Cradle } from '@fastify/awilix';
import { createContainer } from 'awilix';
import { describe, expect, test } from 'vitest';
import { ZodError } from 'zod';

import { registerServices } from '../../../bootstrap/di/register-services.di.ts';
import { NameSchema } from '../../../domain/schemas/name.schema.ts';
import { SlugSchema } from '../../../domain/schemas/slug.schema.ts';
import { NameGeneratorService } from './name-generator.service.ts';
import { SlugGeneratorService } from './slug-generator.service.ts';

describe.each([
    ['name', new NameGeneratorService(), NameSchema],
    ['slug', new SlugGeneratorService(), SlugSchema],
] as const)('%s generation', (_kind, service, schema) => {
    test.each([
        ['Only English Name Hare', 'only-english-name-hare'],
        ['  Café déjà vu 42! ', 'cafe-deja-vu-42'],
        ['Привет мир', 'privet-mir'],
        ['--Hello___WORLD...again--', 'hello-world-again'],
        ['a', 'a'],
    ])('transliterates and normalizes %s', (input, expected) => {
        // ARRANGE
        // ACT
        const result = service.generate(input);

        // ASSERT
        expect(result).toBe(expected);
        expect(schema.parse(result)).toBe(result);
    });

    test.each(['', '   ', '---', '😀'])('rejects input with no usable characters: %s', (input) => {
        // ARRANGE
        // ACT
        const act = service.generate.bind(service, input);

        // ASSERT
        expect(act).toThrow(ZodError);
    });

    test.each(['', '-name', 'name-', 'two--words', 'Uppercase', 'café', 'a_b', 'a.b', 'a b'])(
        'schema rejects invalid values: %s',
        (value) => {
            // ARRANGE
            // ACT
            const actual = schema.safeParse(value).success;

            // ASSERT
            expect(actual).toBe(false);
        }
    );
});

describe('service registration', () => {
    test('registers both generators as singleton services', () => {
        // ARRANGE
        const container = createContainer<Cradle>();
        registerServices(container);

        // ACT
        const actual = container.cradle.nameGenerator.generate('Café Name');

        // ASSERT
        expect(actual).toBe('cafe-name');
        expect(container.cradle.slugGenerator.generate('Café Slug')).toBe('cafe-slug');
        expect(container.resolve('nameGenerator')).toBe(container.resolve('nameGenerator'));
        expect(container.resolve('slugGenerator')).toBe(container.resolve('slugGenerator'));
    });
});
