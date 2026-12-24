import { UploadSessionFileChunkInitialByteSchema } from '../../schemas/upload-session/file-chunk.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface InitialByteProperties {
    value: bigint;
}

export class InitialByte extends ValueObject<InitialByteProperties> {
    private constructor(properties: InitialByteProperties) {
        super(properties);
    }

    static from(value: bigint): InitialByte {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid initial byte value');
        }

        return new InitialByte({ value });
    }

    static isValid(value: bigint): boolean {
        return UploadSessionFileChunkInitialByteSchema.safeParse(value).success;
    }

    get value(): bigint {
        return this.properties.value;
    }
}
