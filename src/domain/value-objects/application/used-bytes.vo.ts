import { ApplicationUsedBytesSchema } from '../../schemas/application/application.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface UsedBytesProperties {
    value: bigint;
}

export class UsedBytes extends ValueObject<UsedBytesProperties> {
    private constructor(properties: UsedBytesProperties) {
        super(properties);
    }

    static from(value: bigint | number | string): UsedBytes {
        if (!this.isValid(value)) {
            throw this.toDomainError(`Invalid application Used bytes: ${value}`);
        }

        return new UsedBytes({ value: BigInt(value) });
    }

    static isValid(value: bigint | number | string): boolean {
        return ApplicationUsedBytesSchema.safeParse(value).success;
    }

    get value(): bigint {
        return this.properties.value;
    }
}
