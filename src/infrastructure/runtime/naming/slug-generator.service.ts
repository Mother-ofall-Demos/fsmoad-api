import type { SlugGeneratorPort } from '../../../domain/ports/slug-generator.port.ts';
import { SlugSchema } from '../../../domain/schemas/slug.schema.ts';
import { transliterateName } from './transliterate-name.ts';

export class SlugGeneratorService implements SlugGeneratorPort {
    generate(value: string): string {
        return SlugSchema.parse(transliterateName(value));
    }
}
