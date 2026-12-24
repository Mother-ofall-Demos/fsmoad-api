import { FileRowVersionSchema } from '../../schemas/file/file.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface RowVersionProperties {
    value: bigint;
}

export class RowVersion extends ValueObject<RowVersionProperties> {
    private constructor(properties: RowVersionProperties) {
        super(properties);
    }

    static initialize(): RowVersion {
        return new RowVersion({ value: 1n });
    }

    static from(value: bigint): RowVersion {
        if (!this.isValid(value)) {
            throw this.toDomainError(`Invalid file row version: ${value}`);
        }
        return new RowVersion({ value });
    }

    static isValid(value: bigint): boolean {
        return FileRowVersionSchema.safeParse(value).success;
    }

    get value(): bigint {
        return this.properties.value;
    }
}
