import type { HealthCheckPort } from '../../../src/domain/ports/health-check.port.ts';
import { createMockPort } from '../shared/mock-port.helper.ts';

export function createMockHealthCheck() {
    const port = createMockPort<HealthCheckPort>({ check: true });
    port.check.mockResolvedValue();
    return port;
}
