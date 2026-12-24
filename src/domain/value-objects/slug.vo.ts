import type { SlugGeneratorPort } from '../ports/slug-generator.port.ts';
import { SlugSchema } from '../schemas/slug.schema.ts';
import { ValueObject } from '../shared/value-object.base.ts';

interface SlugProperties {
    value: string;
}

export class Slug extends ValueObject<SlugProperties> {
    protected constructor(properties: SlugProperties) {
        super(properties);
    }

    static generate<T extends typeof Slug>(
        this: T,
        value: string,
        slugGenerator: SlugGeneratorPort
    ): T['prototype'] {
        return this.from(slugGenerator.generate(value));
    }

    static from<T extends typeof Slug>(this: T, value: string): T['prototype'] {
        const parsed = SlugSchema.safeParse(value);
        if (!parsed.success) throw this.toDomainError('Invalid slug');
        return new this({ value: parsed.data });
    }

    static isValid(value: string): boolean {
        return SlugSchema.safeParse(value).success;
    }

    get value(): string {
        return this.properties.value;
    }
}
