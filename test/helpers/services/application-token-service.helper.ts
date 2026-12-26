import { createHash } from 'node:crypto';

import type {
    ApplicationTokenPort,
    GeneratedApplicationToken,
} from '../../../src/domain/ports/application-token.port.ts';
import { createMockPort } from '../shared/mock-port.helper.ts';

export function createGeneratedApplicationToken(): GeneratedApplicationToken {
    const keyPrefix = '0123456789abcdef';
    const token = `fsmoad_${keyPrefix}_${'a'.repeat(64)}`;
    return { token, keyPrefix, keyHash: createHash('sha256').update(token).digest() };
}

export function createMockApplicationTokenService(credential = createGeneratedApplicationToken()) {
    const port = createMockPort<ApplicationTokenPort>({
        generate: true,
        validate: true,
    });
    port.generate.mockReturnValue(credential);
    port.validate.mockReturnValue(true);
    return port;
}
