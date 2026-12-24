import { ApplicationQuotaBytesSchema } from '../../schemas/application/application.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface QuotaBytesProperties {
    value: bigint;
}

export class QuotaBytes extends ValueObject<QuotaBytesProperties> {
    private constructor(properties: QuotaBytesProperties) {
        super(properties);
    }

    static from(value: bigint | number | string): QuotaBytes {
        if (!this.isValid(value)) {
            throw this.toDomainError(`Invalid application quota bytes: ${value}`);
        }

        return new QuotaBytes({ value: BigInt(value) });
    }

    static isValid(value: bigint | number | string): boolean {
        return ApplicationQuotaBytesSchema.safeParse(value).success;
    }

    get value(): bigint {
        return this.properties.value;
    }
}
