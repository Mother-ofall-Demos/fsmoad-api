import type { DigitsGeneratorPort } from '../../../src/domain/ports/digits-generator.port.ts';
import { createMockPort } from '../shared/mock-port.helper.ts';

export function createMockDigitsGenerator(value = '1234') {
    const port = createMockPort<DigitsGeneratorPort>({ generate: true });
    port.generate.mockReturnValue(value);
    return port;
}
