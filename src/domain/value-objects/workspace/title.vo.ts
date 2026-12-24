import { WorkspaceTitleSchema } from '../../schemas/workspace/workspace.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface TitleProperties {
    value: string;
}

export class Title extends ValueObject<TitleProperties> {
    private constructor(properties: TitleProperties) {
        super(properties);
    }

    static from(value: string): Title {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid workspace title');
        }

        return new Title({ value });
    }

    static isValid(value: string): boolean {
        return WorkspaceTitleSchema.safeParse(value).success;
    }

    get value(): string {
        return this.properties.value;
    }
}
