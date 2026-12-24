import { ResponseContentLengthSchema } from '../../../schemas/auditing/response.schema.ts';
import { ValueObject } from '../../../shared/value-object.base.ts';

interface ContentLengthProperties {
    value: bigint;
}

export class ContentLength extends ValueObject<ContentLengthProperties> {
    private constructor(properties: ContentLengthProperties) {
        super(properties);
    }

    static from(value: bigint): ContentLength {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid content length');
        }
        return new ContentLength({ value });
    }

    static isValid(value: bigint): boolean {
        return ResponseContentLengthSchema.safeParse(value).success;
    }

    get value(): bigint {
        return this.properties.value;
    }
}
