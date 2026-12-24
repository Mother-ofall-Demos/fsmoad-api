import { ApplicationTokenKeyPrefixSchema } from '../../schemas/application/application-token.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface KeyPrefixProperties {
    value: string;
}

export class KeyPrefix extends ValueObject<KeyPrefixProperties> {
    private constructor(properties: KeyPrefixProperties) {
        super(properties);
    }

    static from(value: string): KeyPrefix {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid key prefix');
        }

        return new KeyPrefix({ value });
    }

    static isValid(value: string): boolean {
        return ApplicationTokenKeyPrefixSchema.safeParse(value).success;
    }

    get value(): string {
        return this.properties.value;
    }
}
