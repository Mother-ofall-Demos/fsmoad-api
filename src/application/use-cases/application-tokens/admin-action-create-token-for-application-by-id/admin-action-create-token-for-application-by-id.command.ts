import type { ApplicationTokenCreate } from '../../../../domain/schemas/application/application-token.schema.ts';

export interface AdminActionCreateTokenForApplicationByIdCommand {
    applicationId: string;
    token: ApplicationTokenCreate;
}
