import { WorkspaceSlugForWriteSchema } from '../../schemas/workspace/workspace.schema.ts';
import { Slug as SlugBase } from '../slug.vo.ts';

export class Slug extends SlugBase {
    static forWrite(value: string): Slug {
        const parsed = WorkspaceSlugForWriteSchema.safeParse(value);
        if (!parsed.success) throw this.toDomainError('Invalid workspace slug');
        return new Slug({ value: parsed.data });
    }
}
