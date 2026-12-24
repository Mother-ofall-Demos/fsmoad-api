import { FileSizeBytesSchema } from '../../schemas/file/file.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface SizeBytesProperties {
    value: bigint;
}

export class SizeBytes extends ValueObject<SizeBytesProperties> {
    private constructor(properties: SizeBytesProperties) {
        super(properties);
    }

    static from(value: bigint): SizeBytes {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid file size in bytes');
        }
        return new SizeBytes({ value });
    }

    static isValid(value: bigint): boolean {
        return FileSizeBytesSchema.safeParse(value).success;
    }

    get value(): bigint {
        return this.properties.value;
    }
}
