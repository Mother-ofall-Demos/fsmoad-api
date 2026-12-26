import type { UtcDatePort } from '../../../src/domain/ports/utc-date.port.ts';
import { createMockPort } from '../shared/mock-port.helper.ts';

export function createMockUtcDateService(value: Date | UtcDatePort['now']) {
    const port = createMockPort<UtcDatePort>({ now: true });
    port.now.mockImplementation(typeof value === 'function' ? value : () => value);
    return port;
}
