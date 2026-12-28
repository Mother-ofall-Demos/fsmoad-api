import {
    MAXIMUM_CONCURRENT_UPLOAD_CREATIONS,
    MAXIMUM_CONCURRENT_UPLOAD_CREATIONS_PER_APPLICATION,
} from '../../../domain/constants/upload-session.constants.ts';

/** Bound work waiting for the database without retaining a queue of request bodies. */
export class UploadCreationLimiter {
    private readonly activeByApplication = new Map<string, number>();
    private active = 0;

    tryAcquire(applicationId: string): boolean {
        const tenantCount = this.activeByApplication.get(applicationId) ?? 0;
        if (
            this.active >= MAXIMUM_CONCURRENT_UPLOAD_CREATIONS ||
            tenantCount >= MAXIMUM_CONCURRENT_UPLOAD_CREATIONS_PER_APPLICATION
        ) {
            return false;
        }
        this.activeByApplication.set(applicationId, tenantCount + 1);
        this.active++;
        return true;
    }

    release(applicationId: string): void {
        const tenantCount = this.activeByApplication.get(applicationId);
        if (!tenantCount) return;

        if (tenantCount === 1) {
            this.activeByApplication.delete(applicationId);
        } else {
            this.activeByApplication.set(applicationId, tenantCount - 1);
        }

        this.active--;
    }
}
