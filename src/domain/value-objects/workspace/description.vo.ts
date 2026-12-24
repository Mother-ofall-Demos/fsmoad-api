import { WorkspaceDescriptionSchema } from '../../schemas/workspace/workspace.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface DescriptionProperties {
    value: string;
}

export class Description extends ValueObject<DescriptionProperties> {
    private constructor(properties: DescriptionProperties) {
        super(properties);
    }

    static from(value: string): Description {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid workspace description');
        }

        return new Description({ value });
    }

    static isValid(value: string): boolean {
        return WorkspaceDescriptionSchema.safeParse(value).success;
    }

    get value(): string {
        return this.properties.value;
    }
}
