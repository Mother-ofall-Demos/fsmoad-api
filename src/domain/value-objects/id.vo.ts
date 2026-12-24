import type { IdGeneratorPort } from '../ports/id-generator.port.ts';
import { IdSchema } from '../schemas/id.schema.ts';
import { ValueObject } from '../shared/value-object.base.ts';

interface IdProperties {
    value: string;
}

export class Id extends ValueObject<IdProperties> {
    protected constructor(properties: IdProperties) {
        super(properties);
    }

    static generate<T extends typeof Id>(this: T, idGenerator: IdGeneratorPort): T['prototype'] {
        return this.from(idGenerator.generate());
    }

    static from<T extends typeof Id>(this: T, value: string): T['prototype'] {
        const parsed = IdSchema.safeParse(value);
        if (!parsed.success) throw this.toDomainError('Invalid ID');
        return new this({ value: parsed.data });
    }

    static isValid(value: string): boolean {
        return IdSchema.safeParse(value).success;
    }

    get value(): string {
        return this.properties.value;
    }
}
