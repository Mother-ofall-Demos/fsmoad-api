import { FileStatusSchema } from '../../schemas/file/file.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';
import type { FileStatus as FileStatusType } from '../../types/file/status.type.ts';

interface StatusProperties {
    value: FileStatusType;
}

export class Status extends ValueObject<StatusProperties> {
    private constructor(properties: StatusProperties) {
        super(properties);
    }

    static from(value: string): Status {
        if (!this.isValid(value)) {
            throw this.toDomainError(`Invalid file status: ${value}`);
        }
        return new Status({ value });
    }

    static isValid(value: string): value is FileStatusType {
        return FileStatusSchema.safeParse(value).success;
    }

    get value(): FileStatusType {
        return this.properties.value;
    }
}
