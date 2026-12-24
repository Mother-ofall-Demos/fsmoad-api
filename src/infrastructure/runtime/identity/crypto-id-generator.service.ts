import { randomUUID } from 'node:crypto';

import type { IdGeneratorPort } from '../../../domain/ports/id-generator.port.ts';

export class CryptoIdGeneratorService implements IdGeneratorPort {
    public generate(): string {
        return randomUUID();
    }
}
