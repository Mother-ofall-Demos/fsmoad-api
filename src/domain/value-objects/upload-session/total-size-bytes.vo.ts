import { UploadSessionTotalSizeBytesSchema } from '../../schemas/upload-session/upload-session.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface TotalSizeBytesProperties {
    value: bigint;
}

export class TotalSizeBytes extends ValueObject<TotalSizeBytesProperties> {
    private constructor(properties: TotalSizeBytesProperties) {
        super(properties);
    }

    static from(value: bigint): TotalSizeBytes {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid file size in bytes');
        }
        return new TotalSizeBytes({ value });
    }

    static isValid(value: bigint): boolean {
        return UploadSessionTotalSizeBytesSchema.safeParse(value).success;
    }

    get value(): bigint {
        return this.properties.value;
    }
}
