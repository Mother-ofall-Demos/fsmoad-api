import {
    type UploadFilePublicationMetadata,
    UploadFilePublicationMetadataSchema,
} from '../../schemas/upload-session/upload-session.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

const PublicationMetadataValueSchema = UploadFilePublicationMetadataSchema.readonly().nullable();

interface FilePublicationMetadataProperties {
    value: Readonly<UploadFilePublicationMetadata> | null;
}

export class FilePublicationMetadata extends ValueObject<FilePublicationMetadataProperties> {
    private constructor(value: FilePublicationMetadataProperties['value']) {
        super({ value });
    }

    static from(value: unknown): FilePublicationMetadata {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid file publication metadata');
        }
        return new FilePublicationMetadata(PublicationMetadataValueSchema.parse(value));
    }

    static isValid(value: unknown): boolean {
        return PublicationMetadataValueSchema.safeParse(value).success;
    }

    get value(): FilePublicationMetadataProperties['value'] {
        return this.properties.value;
    }
}
