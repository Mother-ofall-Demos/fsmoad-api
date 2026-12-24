import { ResponseLevelSchema } from '../../../schemas/auditing/response.schema.ts';
import { ValueObject } from '../../../shared/value-object.base.ts';
import type { ResponseLevel } from '../../../types/auditing/response/response-level.type.ts';

interface LevelProperties {
    value: ResponseLevel;
}

export class Level extends ValueObject<LevelProperties> {
    private constructor(properties: LevelProperties) {
        super(properties);
    }

    static from(value: string): Level {
        if (!this.isValid(value)) {
            throw this.toDomainError(`Invalid response level: ${value}`);
        }

        return new Level({ value });
    }

    static isValid(value: string): value is ResponseLevel {
        return ResponseLevelSchema.safeParse(value).success;
    }

    get value(): ResponseLevel {
        return this.properties.value;
    }
}
