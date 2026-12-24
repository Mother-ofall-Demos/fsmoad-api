import { FileMetadataSchema } from '../../schemas/file/file.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface MetadataProperties {
    value: Record<string, unknown>;
}

export class Metadata extends ValueObject<MetadataProperties> {
    private constructor(properties: MetadataProperties) {
        super(properties);
    }

    static from(value: string): Metadata {
        const parsedValue = JSON.parse(value);

        if (!this.isValid(parsedValue)) {
            throw this.toDomainError('Invalid file metadata');
        }
        return new Metadata({ value: parsedValue });
    }

    static isValid(value: Record<string, unknown>): boolean {
        return FileMetadataSchema.safeParse(value).success;
    }

    get value(): Record<string, unknown> {
        return this.properties.value;
    }
}
