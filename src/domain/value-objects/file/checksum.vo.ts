import { FileChecksumSchema } from '../../schemas/file/file.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface ChecksumProperties {
    value: string;
}

export class Checksum extends ValueObject<ChecksumProperties> {
    private constructor(properties: ChecksumProperties) {
        super(properties);
    }

    static from(value: string): Checksum {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid file checksum');
        }
        return new Checksum({ value });
    }

    static isValid(value: string): boolean {
        return FileChecksumSchema.safeParse(value).success;
    }

    get value(): string {
        return this.properties.value;
    }
}
