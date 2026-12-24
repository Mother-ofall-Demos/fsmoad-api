import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

import {
    APPLICATION_TOKEN_KEY_CONSTANT_PREFIX,
    APPLICATION_TOKEN_KEY_HASH_ALGORITHM,
    APPLICATION_TOKEN_KEY_HASH_BYTES_COUNT,
    APPLICATION_TOKEN_KEY_PARTS_STRING,
    APPLICATION_TOKEN_KEY_PREFIX_BYTES_COUNT,
    APPLICATION_TOKEN_KEY_SEPARATOR,
} from '../../../domain/constants/application-token.constants.ts';
import type {
    ApplicationTokenPort,
    GeneratedApplicationToken,
} from '../../../domain/ports/application-token.port.ts';
import {
    ApplicationTokenKeyHashSchema,
    ApplicationTokenSchema,
} from '../../../domain/schemas/application/application-token.schema.ts';

export class ApplicationTokenService implements ApplicationTokenPort {
    public generate(): GeneratedApplicationToken {
        const keyPrefix = randomBytes(APPLICATION_TOKEN_KEY_PREFIX_BYTES_COUNT).toString(
            APPLICATION_TOKEN_KEY_PARTS_STRING
        );
        const keySecret = randomBytes(APPLICATION_TOKEN_KEY_HASH_BYTES_COUNT).toString(
            APPLICATION_TOKEN_KEY_PARTS_STRING
        );
        const token = [APPLICATION_TOKEN_KEY_CONSTANT_PREFIX, keyPrefix, keySecret].join(
            APPLICATION_TOKEN_KEY_SEPARATOR
        );
        const keyHash = createHash(APPLICATION_TOKEN_KEY_HASH_ALGORITHM).update(token).digest();

        return { token, keyPrefix, keyHash };
    }

    public validate(token: unknown, keyHash: unknown): boolean {
        const parsedToken = ApplicationTokenSchema.safeParse(token);
        const parsedHash = ApplicationTokenKeyHashSchema.safeParse(keyHash);
        if (!parsedToken.success || !parsedHash.success) return false;

        const digest = createHash(APPLICATION_TOKEN_KEY_HASH_ALGORITHM)
            .update(parsedToken.data)
            .digest();
        return timingSafeEqual(digest, parsedHash.data);
    }
}
