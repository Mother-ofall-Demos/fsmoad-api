import { UploadSessionPartsOnDemandSchema } from '../../schemas/upload-session/upload-session.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface PartsOnDemandProperties {
    value: boolean;
}

export class PartsOnDemand extends ValueObject<PartsOnDemandProperties> {
    private constructor(properties: PartsOnDemandProperties) {
        super(properties);
    }

    static from(value: boolean): PartsOnDemand {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid upload session parts-on-demand flag');
        }
        return new PartsOnDemand({ value });
    }

    static isValid(value: unknown): value is boolean {
        return UploadSessionPartsOnDemandSchema.safeParse(value).success;
    }

    get value(): boolean {
        return this.properties.value;
    }
}
