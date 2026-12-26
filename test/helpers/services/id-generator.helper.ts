import type { IdGeneratorPort } from '../../../src/domain/ports/id-generator.port.ts';
import { createMockPort } from '../shared/mock-port.helper.ts';

export function createMockIdGenerator(value: string | IdGeneratorPort['generate']) {
    const port = createMockPort<IdGeneratorPort>({ generate: true });
    port.generate.mockImplementation(typeof value === 'function' ? value : () => value);
    return port;
}
