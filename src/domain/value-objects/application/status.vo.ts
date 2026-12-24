import { ApplicationStatusSchema } from '../../schemas/application/application.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';
import type { ApplicationStatus } from '../../types/application/status.type.ts';

interface StatusProperties {
    value: ApplicationStatus;
}

export class Status extends ValueObject<StatusProperties> {
    private constructor(properties: StatusProperties) {
        super(properties);
    }

    static from(value: string): Status {
        if (!this.isValid(value)) {
            throw this.toDomainError(`Invalid application status: ${value}`);
        }

        return new Status({ value });
    }

    static isValid(value: string): value is ApplicationStatus {
        return ApplicationStatusSchema.safeParse(value).success;
    }

    get value(): ApplicationStatus {
        return this.properties.value;
    }
}
