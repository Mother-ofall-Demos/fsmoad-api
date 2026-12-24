import { FileExtensionSchema } from '../../schemas/file/file.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface ExtensionProperties {
    value: string;
}

export class Extension extends ValueObject<ExtensionProperties> {
    private constructor(properties: ExtensionProperties) {
        super(properties);
    }

    static from(value: string): Extension {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid file extension');
        }
        return new Extension({ value });
    }

    static isValid(value: string): boolean {
        return FileExtensionSchema.safeParse(value).success;
    }

    get value(): string {
        return this.properties.value;
    }
}
