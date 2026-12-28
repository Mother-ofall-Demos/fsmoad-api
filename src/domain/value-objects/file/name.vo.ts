import { FileNameForWriteSchema } from '../../schemas/file/file.schema.ts';
import { Name as NameBase } from '../name.vo.ts';

export class Name extends NameBase {
    static forWrite(value: string): Name {
        const parsed = FileNameForWriteSchema.safeParse(value);
        if (!parsed.success) throw this.toDomainError('Invalid file name');
        return new Name({ value: parsed.data });
    }
}
