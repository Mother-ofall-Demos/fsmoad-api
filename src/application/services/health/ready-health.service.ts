import { HEALTH_STATUS } from '../../../domain/types/health/status.type.ts';
import type { LiveHealthService, LiveHealthSnapshot } from './live-health.service.ts';

export class ReadyHealthService {
    private readonly liveHealthService: Pick<LiveHealthService, 'getStatus'>;

    constructor({
        liveHealthService,
    }: {
        liveHealthService: Pick<LiveHealthService, 'getStatus'>;
    }) {
        this.liveHealthService = liveHealthService;
    }

    public async getStatus(isUnderPressure: () => boolean): Promise<LiveHealthSnapshot> {
        // Share liveness's pending operations and sample overload after dependency checks finish.
        const health = await this.liveHealthService.getStatus();
        if (!isUnderPressure()) {
            return health;
        }

        return {
            ...health,
            status:
                health.status === HEALTH_STATUS.UNHEALTHY
                    ? HEALTH_STATUS.UNHEALTHY
                    : HEALTH_STATUS.DEGRADED,
            components: {
                ...health.components,
                api: { status: HEALTH_STATUS.DEGRADED },
            },
        };
    }
}
