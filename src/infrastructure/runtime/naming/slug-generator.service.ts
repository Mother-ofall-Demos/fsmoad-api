import type { SlugGeneratorPort } from '../../../domain/ports/slug-generator.port.ts';
import { WorkspaceSlugForWriteSchema } from '../../../domain/schemas/workspace/workspace.schema.ts';
import { fitPathParameter } from '../../../domain/shared/fit-path-parameter.ts';
import { transliterateName } from './transliterate-name.ts';

export class SlugGeneratorService implements SlugGeneratorPort {
    generate(value: string): string {
        return WorkspaceSlugForWriteSchema.parse(fitPathParameter(transliterateName(value)));
    }
}
