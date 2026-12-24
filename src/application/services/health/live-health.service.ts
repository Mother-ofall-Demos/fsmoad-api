import type { HealthCheckPort } from '../../../domain/ports/health-check.port.ts';
import type { UtcDatePort } from '../../../domain/ports/utc-date.port.ts';
import { HEALTH_STATUS, type HealthStatus } from '../../../domain/types/health/status.type.ts';

export interface ComponentHealth {
    status: HealthStatus;
}

export interface LiveHealthSnapshot {
    status: HealthStatus;
    components: {
        api: ComponentHealth;
        storage: { objects: ComponentHealth; staging: ComponentHealth };
        database: ComponentHealth;
    };
    timestamp: string;
}

/** Bound the response even when a dependency stops responding. */
const CHECK_TIMEOUT_MS = 2000;

export class LiveHealthService {
    private readonly objectsHealthCheck: HealthCheckPort;
    private readonly stagingHealthCheck: HealthCheckPort;
    private readonly databaseHealthCheck: HealthCheckPort;
    private readonly utcDateService: UtcDatePort;
    private readonly inFlightChecks = new Map<HealthCheckPort, Promise<ComponentHealth>>();

    constructor({
        objectsHealthCheck,
        stagingHealthCheck,
        databaseHealthCheck,
        utcDateService,
    }: {
        objectsHealthCheck: HealthCheckPort;
        stagingHealthCheck: HealthCheckPort;
        databaseHealthCheck: HealthCheckPort;
        utcDateService: UtcDatePort;
    }) {
        this.objectsHealthCheck = objectsHealthCheck;
        this.stagingHealthCheck = stagingHealthCheck;
        this.databaseHealthCheck = databaseHealthCheck;
        this.utcDateService = utcDateService;
    }

    public async getStatus(): Promise<LiveHealthSnapshot> {
        const [objects, staging, database] = await Promise.all([
            this.inspect(this.objectsHealthCheck),
            this.inspect(this.stagingHealthCheck),
            this.inspect(this.databaseHealthCheck),
        ]);
        const dependencies = [objects, staging, database];
        let status: HealthStatus = HEALTH_STATUS.DEGRADED;
        if (dependencies.every((component) => component.status === HEALTH_STATUS.HEALTHY)) {
            status = HEALTH_STATUS.HEALTHY;
        } else if (
            dependencies.every((component) => component.status === HEALTH_STATUS.UNHEALTHY)
        ) {
            status = HEALTH_STATUS.UNHEALTHY;
        }

        return {
            status,
            components: {
                api: { status: HEALTH_STATUS.HEALTHY },
                storage: { objects, staging },
                database,
            },
            timestamp: this.utcDateService.now().toISOString(),
        };
    }

    private inspect(healthCheck: HealthCheckPort): Promise<ComponentHealth> {
        const inFlight = this.inFlightChecks.get(healthCheck);
        if (inFlight) {
            return inFlight;
        }

        const operation = Promise.resolve()
            .then(() => healthCheck.check())
            .finally(() => {
                // Release the slot only when the actual operation settles, even after a timeout.
                this.inFlightChecks.delete(healthCheck);
            });
        const result = this.waitForCheck(operation);
        // Retain a timed-out result so later probes neither start work nor attach more waiters.
        this.inFlightChecks.set(healthCheck, result);
        return result;
    }

    private async waitForCheck(operation: Promise<void>): Promise<ComponentHealth> {
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
            await Promise.race([
                new Promise<never>((_resolve, reject) => {
                    timer = setTimeout(
                        () => reject(new Error('Health check timed out')),
                        CHECK_TIMEOUT_MS
                    );
                }),
                operation,
            ]);
            return { status: HEALTH_STATUS.HEALTHY };
        } catch {
            return { status: HEALTH_STATUS.UNHEALTHY };
        } finally {
            clearTimeout(timer);
        }
    }
}
