import {
    FileNamespaceForWriteSchema,
    FileNamespaceSchema,
} from '../../schemas/file/file.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface NamespaceProperties {
    value: string;
}

export class Namespace extends ValueObject<NamespaceProperties> {
    private constructor(properties: NamespaceProperties) {
        super(properties);
    }

    static from(value: string): Namespace {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid namespace');
        }
        return new Namespace({ value });
    }

    static forWrite(value: string): Namespace {
        const parsed = FileNamespaceForWriteSchema.safeParse(value);
        if (!parsed.success) throw this.toDomainError('Invalid namespace');
        return new Namespace({ value: parsed.data });
    }

    static isValid(value: string): boolean {
        return FileNamespaceSchema.safeParse(value).success;
    }

    get value(): string {
        return this.properties.value;
    }
}
