import type { LoggerPort } from '../../../src/domain/ports/logger.port.ts';
import { withStorageLogging } from '../../../src/infrastructure/telemetry/storage-logging.ts';
import { createMockLocalStorageEngineService } from '../services/local-storage-engine.helper.ts';
import { createMockPort } from '../shared/mock-port.helper.ts';

export function createStorageLoggingFixture() {
    const engine = createMockLocalStorageEngineService();
    const logger = createMockPort<LoggerPort>({ info: true, warn: true, error: true });
    return { engine, logger, observed: withStorageLogging(engine, logger) };
}
