import { ResponseMessageSchema } from '../../../schemas/auditing/response.schema.ts';
import { ValueObject } from '../../../shared/value-object.base.ts';

interface MessageProperties {
    value: string;
}

export class Message extends ValueObject<MessageProperties> {
    private constructor(properties: MessageProperties) {
        super(properties);
    }

    static from(value: string): Message {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid message');
        }
        return new Message({ value });
    }

    static isValid(value: string): boolean {
        return ResponseMessageSchema.safeParse(value).success;
    }

    get value(): string {
        return this.properties.value;
    }
}
