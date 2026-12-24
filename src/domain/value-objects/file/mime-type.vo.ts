import { FileMimeTypeSchema } from '../../schemas/file/file.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface MimeTypeProperties {
    value: string;
}

export class MimeType extends ValueObject<MimeTypeProperties> {
    private constructor(properties: MimeTypeProperties) {
        super(properties);
    }

    static from(value: string): MimeType {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid MIME type');
        }
        return new MimeType({ value });
    }

    static isValid(value: string): boolean {
        return FileMimeTypeSchema.safeParse(value).success;
    }

    get value(): string {
        return this.properties.value;
    }
}
