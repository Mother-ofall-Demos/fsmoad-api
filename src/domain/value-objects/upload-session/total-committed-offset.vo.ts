import { UploadSessionFileChunkTotalCommittedOffsetSchema } from '../../schemas/upload-session/file-chunk.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface TotalCommittedOffsetProperties {
    value: bigint;
}

export class TotalCommittedOffset extends ValueObject<TotalCommittedOffsetProperties> {
    private constructor(properties: TotalCommittedOffsetProperties) {
        super(properties);
    }

    static from(value: bigint): TotalCommittedOffset {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid total committed offset value');
        }

        return new TotalCommittedOffset({ value });
    }

    static isValid(value: bigint): boolean {
        return UploadSessionFileChunkTotalCommittedOffsetSchema.safeParse(value).success;
    }

    get value(): bigint {
        return this.properties.value;
    }
}
