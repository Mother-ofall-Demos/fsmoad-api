import { MethodSchema } from '../../schemas/auditing/method.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';
import type { HttpMethod } from '../../types/auditing/http-method.type.ts';

interface MethodProperties {
    value: HttpMethod;
}

export class Method extends ValueObject<MethodProperties> {
    private constructor(properties: MethodProperties) {
        super(properties);
    }

    static from(value: string): Method {
        if (!this.isValid(value)) {
            throw this.toDomainError(`Invalid request method: ${value}`);
        }
        return new Method({ value });
    }

    static isValid(value: string): value is HttpMethod {
        return MethodSchema.safeParse(value).success;
    }

    get value(): HttpMethod {
        return this.properties.value;
    }
}
