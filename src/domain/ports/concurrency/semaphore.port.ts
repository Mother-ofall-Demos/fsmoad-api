export interface SemaphorePort {
    acquire(): Promise<void>;
    release(): void;
}
