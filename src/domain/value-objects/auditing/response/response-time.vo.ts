import { ResponseResponseTimeSchema } from '../../../schemas/auditing/response.schema.ts';
import { ValueObject } from '../../../shared/value-object.base.ts';

interface ResponseTimeProperties {
    value: number;
}

export class ResponseTime extends ValueObject<ResponseTimeProperties> {
    private constructor(properties: ResponseTimeProperties) {
        super(properties);
    }

    static from(value: number): ResponseTime {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid response time');
        }
        return new ResponseTime({ value });
    }

    static isValid(value: number): boolean {
        return ResponseResponseTimeSchema.safeParse(value).success;
    }

    get value(): number {
        return this.properties.value;
    }
}
