/** A probe succeeds by resolving and reports failure by rejecting. */
export interface HealthCheckPort {
    check(): Promise<void>;
}
