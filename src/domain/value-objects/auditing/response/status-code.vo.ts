import { ResponseStatusCodeSchema } from '../../../schemas/auditing/response.schema.ts';
import { ValueObject } from '../../../shared/value-object.base.ts';

interface StatusCodeProperties {
    value: number;
}

export class StatusCode extends ValueObject<StatusCodeProperties> {
    private constructor(properties: StatusCodeProperties) {
        super(properties);
    }

    static from(value: number): StatusCode {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid status code');
        }
        return new StatusCode({ value });
    }

    static isValid(value: number): boolean {
        return ResponseStatusCodeSchema.safeParse(value).success;
    }

    get value(): number {
        return this.properties.value;
    }
}
