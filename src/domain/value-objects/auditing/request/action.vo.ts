import { RequestActionSchema } from '../../../schemas/auditing/request.schema.ts';
import { ValueObject } from '../../../shared/value-object.base.ts';

interface ActionProperties {
    value: string;
}

export class Action extends ValueObject<ActionProperties> {
    private constructor(properties: ActionProperties) {
        super(properties);
    }

    static from(value: string): Action {
        if (!this.isValid(value)) {
            throw this.toDomainError(`Invalid request action: ${value}`);
        }
        return new Action({ value });
    }

    static isValid(value: string): boolean {
        return RequestActionSchema.safeParse(value).success;
    }

    get value(): string {
        return this.properties.value;
    }
}
