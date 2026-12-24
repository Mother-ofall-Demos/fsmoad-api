import { randomInt } from 'node:crypto';

import type { DigitsGeneratorPort } from '../../../domain/ports/digits-generator.port.ts';

export class CryptoDigitsGeneratorService implements DigitsGeneratorPort {
    generate(count: number): string {
        if (!Number.isSafeInteger(count) || count < 0) {
            throw new RangeError('Digit count must be a nonnegative safe integer');
        }

        let digits = '';
        for (let index = 0; index < count; index += 1) {
            digits += randomInt(10).toString();
        }
        return digits;
    }
}
