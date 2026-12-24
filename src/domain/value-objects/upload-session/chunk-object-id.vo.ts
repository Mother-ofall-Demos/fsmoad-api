import { UploadSessionFileChunkObjectIdSchema } from '../../schemas/upload-session/file-chunk.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface ChunkObjectIdProperties {
    value: string;
}

export class ChunkObjectId extends ValueObject<ChunkObjectIdProperties> {
    private constructor(properties: ChunkObjectIdProperties) {
        super(properties);
    }

    static from(value: string): ChunkObjectId {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid chunk object ID');
        }

        return new ChunkObjectId({ value });
    }

    static isValid(value: string): boolean {
        return UploadSessionFileChunkObjectIdSchema.safeParse(value).success;
    }

    get value(): string {
        return this.properties.value;
    }
}
