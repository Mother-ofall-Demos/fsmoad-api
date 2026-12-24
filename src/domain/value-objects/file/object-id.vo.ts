import type { FileNamePort } from '../../ports/file-name.port.ts';
import { FileObjectIdSchema } from '../../schemas/file/file.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';

interface ObjectIdProperties {
    value: string;
}

export class ObjectId extends ValueObject<ObjectIdProperties> {
    private constructor(properties: ObjectIdProperties) {
        super(properties);
    }

    static generate(generator: FileNamePort): ObjectId {
        const value = generator.generateObjectId();
        return new ObjectId({ value });
    }

    static from(value: string): ObjectId {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid file ObjectId');
        }
        return new ObjectId({ value });
    }

    static isValid(value: string): boolean {
        return FileObjectIdSchema.safeParse(value).success;
    }

    get value(): string {
        return this.properties.value;
    }
}
