import type { NameGeneratorPort } from '../../../domain/ports/name-generator.port.ts';
import { NameSchema } from '../../../domain/schemas/name.schema.ts';
import { transliterateName } from './transliterate-name.ts';

export class NameGeneratorService implements NameGeneratorPort {
    generate(value: string): string {
        return NameSchema.parse(transliterateName(value));
    }
}
