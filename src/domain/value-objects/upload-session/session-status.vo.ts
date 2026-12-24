import { UploadSessionStatusSchema } from '../../schemas/upload-session/upload-session.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';
import type { UploadSessionStatus as UploadSessionStatusType } from '../../types/upload-session/session-status.types.ts';

interface StatusProperties {
    value: UploadSessionStatusType;
}

export class UploadSessionStatus extends ValueObject<StatusProperties> {
    private constructor(properties: StatusProperties) {
        super(properties);
    }

    static from(value: UploadSessionStatusType): UploadSessionStatus {
        if (!this.isValid(value)) {
            throw this.toDomainError(`Invalid upload session status: ${value}`);
        }

        return new UploadSessionStatus({ value });
    }

    static isValid(value: string): value is UploadSessionStatusType {
        return UploadSessionStatusSchema.safeParse(value).success;
    }

    get value(): UploadSessionStatusType {
        return this.properties.value;
    }
}
