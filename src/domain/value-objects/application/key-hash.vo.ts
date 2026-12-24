import { APPLICATION_TOKEN_KEY_PARTS_STRING } from '../../constants/application-token.constants.ts';
import { ApplicationTokenKeyHashSchema } from '../../schemas/application/application-token.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface KeyHashProperties {
    /** Immutable representation for value equality and protection against Buffer mutation. */
    value: string;
}

export class KeyHash extends ValueObject<KeyHashProperties> {
    private constructor(properties: KeyHashProperties) {
        super(properties);
    }

    /** Accepts the keyHash Buffer returned by the application token generator. */
    static from(value: Buffer): KeyHash {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid key hash');
        }

        return new KeyHash({ value: value.toString(APPLICATION_TOKEN_KEY_PARTS_STRING) });
    }

    static isValid(value: unknown): value is Buffer {
        return ApplicationTokenKeyHashSchema.safeParse(value).success;
    }

    get value(): Buffer {
        return Buffer.from(this.properties.value, APPLICATION_TOKEN_KEY_PARTS_STRING);
    }
}
