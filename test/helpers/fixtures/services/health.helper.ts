import {
    LiveHealthService,
    type LiveHealthSnapshot,
} from '../../../../src/application/services/health/live-health.service.ts';
import { HEALTH_STATUS } from '../../../../src/domain/types/health/status.type.ts';
import { createMockHealthCheck } from '../../services/health-check.helper.ts';
import { createMockUtcDateService } from '../../services/utc-date.helper.ts';

export function createLiveHealthFixture() {
    const objectsHealthCheck = createMockHealthCheck();
    const stagingHealthCheck = createMockHealthCheck();
    const databaseHealthCheck = createMockHealthCheck();
    const utcDateService = createMockUtcDateService(() => new Date('2026-12-15T11:30:00.000Z'));
    const service = new LiveHealthService({
        objectsHealthCheck,
        stagingHealthCheck,
        databaseHealthCheck,
        utcDateService,
    });
    return { service, objectsHealthCheck, stagingHealthCheck, databaseHealthCheck, utcDateService };
}

export function createHealthLivenessFixture(
    status = HEALTH_STATUS.HEALTHY as LiveHealthSnapshot['status']
) {
    const {
        service: liveHealthService,
        objectsHealthCheck,
        stagingHealthCheck,
        databaseHealthCheck,
    } = createLiveHealthFixture();
    if (status !== HEALTH_STATUS.HEALTHY)
        databaseHealthCheck.check.mockRejectedValue(new Error('Database offline'));
    if (status === HEALTH_STATUS.UNHEALTHY) {
        objectsHealthCheck.check.mockRejectedValue(new Error('Objects offline'));
        stagingHealthCheck.check.mockRejectedValue(new Error('Staging offline'));
    }
    return { liveHealthService, databaseHealthCheck };
}
