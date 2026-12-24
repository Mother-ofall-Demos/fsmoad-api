import { EndpointSchema } from '../../schemas/auditing/endpoint.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface EndpointProperties {
    value: string;
}

export class Endpoint extends ValueObject<EndpointProperties> {
    private constructor(properties: EndpointProperties) {
        super(properties);
    }

    static from(value: string): Endpoint {
        if (!this.isValid(value)) {
            throw this.toDomainError(`Invalid request endpoint: ${value}`);
        }
        return new Endpoint({ value });
    }

    static isValid(value: string): boolean {
        return EndpointSchema.safeParse(value).success;
    }

    get value(): string {
        return this.properties.value;
    }
}
