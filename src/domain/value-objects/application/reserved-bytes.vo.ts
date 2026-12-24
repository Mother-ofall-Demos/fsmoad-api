import { ApplicationReservedBytesSchema } from '../../schemas/application/application.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface ReservedBytesProperties {
    value: bigint;
}

export class ReservedBytes extends ValueObject<ReservedBytesProperties> {
    private constructor(properties: ReservedBytesProperties) {
        super(properties);
    }

    static from(value: bigint | number | string): ReservedBytes {
        if (!this.isValid(value)) {
            throw this.toDomainError(`Invalid application Reserved bytes: ${value}`);
        }

        return new ReservedBytes({ value: BigInt(value) });
    }

    static isValid(value: bigint | number | string): boolean {
        return ApplicationReservedBytesSchema.safeParse(value).success;
    }

    get value(): bigint {
        return this.properties.value;
    }
}
