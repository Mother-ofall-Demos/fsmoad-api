import { UploadSessionFileChunkPartSignSchema } from '../../schemas/upload-session/file-chunk.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface PartSignProperties {
    value: number;
}

export class PartSign extends ValueObject<PartSignProperties> {
    private constructor(properties: PartSignProperties) {
        super(properties);
    }

    static from(value: number): PartSign {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid part sign value');
        }

        return new PartSign({ value });
    }

    static isValid(value: number): boolean {
        return UploadSessionFileChunkPartSignSchema.safeParse(value).success;
    }

    get value(): number {
        return this.properties.value;
    }
}
