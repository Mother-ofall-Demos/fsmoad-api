import { UploadSessionFileChunkLastByteSchema } from '../../schemas/upload-session/file-chunk.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface LastByteProperties {
    value: bigint;
}

export class LastByte extends ValueObject<LastByteProperties> {
    private constructor(properties: LastByteProperties) {
        super(properties);
    }

    static from(value: bigint): LastByte {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid last byte value');
        }

        return new LastByte({ value });
    }

    static isValid(value: bigint): boolean {
        return UploadSessionFileChunkLastByteSchema.safeParse(value).success;
    }

    get value(): bigint {
        return this.properties.value;
    }
}
