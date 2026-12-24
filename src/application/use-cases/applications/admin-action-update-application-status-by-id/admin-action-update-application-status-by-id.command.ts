import type { ApplicationStatus } from '../../../../domain/types/application/status.type.ts';

export interface AdminActionUpdateApplicationStatusByIdCommand {
    applicationId: string;
    newStatus: ApplicationStatus;
}
