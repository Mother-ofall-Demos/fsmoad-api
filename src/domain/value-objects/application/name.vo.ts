import { ApplicationNameSchema } from '../../schemas/application/application.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface NameProperties {
    value: string;
}

export class Name extends ValueObject<NameProperties> {
    private constructor(properties: NameProperties) {
        super(properties);
    }

    static from(value: string): Name {
        if (!this.isValid(value)) {
            throw this.toDomainError(`Invalid application name: ${value}`);
        }

        return new Name({ value });
    }

    static isValid(value: string): boolean {
        return ApplicationNameSchema.safeParse(value).success;
    }

    get value(): string {
        return this.properties.value;
    }
}
