import { REQUEST_ID_PREFIX } from '../constants/request-id.constants.ts';
import { RequestIdSchema } from '../schemas/request-id.schema.ts';
import { ValueObject } from '../shared/value-object.base.ts';

interface RequestIdProperties {
    value: string;
}

export class RequestId extends ValueObject<RequestIdProperties> {
    private constructor(properties: RequestIdProperties) {
        super(properties);
    }

    static generate(): RequestId {
        return new RequestId({ value: `${REQUEST_ID_PREFIX}${crypto.randomUUID()}` });
    }

    static from(value: string): RequestId {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid RequestId');
        }

        return new RequestId({ value });
    }

    static isValid(value: string): boolean {
        return RequestIdSchema.safeParse(value).success;
    }

    get value(): string {
        return this.properties.value;
    }
}
