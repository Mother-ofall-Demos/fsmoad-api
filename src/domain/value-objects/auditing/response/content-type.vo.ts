import { ResponseContentTypeSchema } from '../../../schemas/auditing/response.schema.ts';
import { ValueObject } from '../../../shared/value-object.base.ts';

interface ContentTypeProperties {
    value: string;
}

export class ContentType extends ValueObject<ContentTypeProperties> {
    private constructor(properties: ContentTypeProperties) {
        super(properties);
    }

    static from(value: string): ContentType {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid content type');
        }
        return new ContentType({ value });
    }

    static isValid(value: string): boolean {
        return ResponseContentTypeSchema.safeParse(value).success;
    }

    get value(): string {
        return this.properties.value;
    }
}
