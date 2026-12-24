import { UploadSessionFileChunkStatusSchema } from '../../schemas/upload-session/file-chunk.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';
import type { UploadSessionChunkStatus as UploadSessionChunkStatusType } from '../../types/upload-session/file-chunk-status.types.ts';

interface ChunkStatusProperties {
    value: UploadSessionChunkStatusType;
}

export class FileChunkStatus extends ValueObject<ChunkStatusProperties> {
    private constructor(properties: ChunkStatusProperties) {
        super(properties);
    }

    static from(value: UploadSessionChunkStatusType): FileChunkStatus {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid chunk status value');
        }

        return new FileChunkStatus({ value });
    }

    static isValid(value: string): value is UploadSessionChunkStatusType {
        return UploadSessionFileChunkStatusSchema.safeParse(value).success;
    }

    get value(): UploadSessionChunkStatusType {
        return this.properties.value;
    }
}
