import type { NameGeneratorPort } from '../ports/name-generator.port.ts';
import { NameSchema } from '../schemas/name.schema.ts';
import { ValueObject } from '../shared/value-object.base.ts';

interface NameProperties {
    value: string;
}

export class Name extends ValueObject<NameProperties> {
    protected constructor(properties: NameProperties) {
        super(properties);
    }

    static generate<T extends typeof Name>(
        this: T,
        value: string,
        nameGenerator: NameGeneratorPort
    ): T['prototype'] {
        return this.from(nameGenerator.generate(value));
    }

    static from<T extends typeof Name>(this: T, value: string): T['prototype'] {
        const parsed = NameSchema.safeParse(value);
        if (!parsed.success) throw this.toDomainError('Invalid name');
        return new this({ value: parsed.data });
    }

    static isValid(value: string): boolean {
        return NameSchema.safeParse(value).success;
    }

    get value(): string {
        return this.properties.value;
    }
}
