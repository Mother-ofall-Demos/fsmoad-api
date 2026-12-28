import { AUTHENTICATION_ADMIN_IDENTITY } from '../../../domain/constants/authentication.constants.ts';
import { Id as ApplicationId } from '../../../domain/value-objects/application/id.vo.ts';

export interface AuditContext {
    requestId: string;
    applicationId?: string | null;
    method: string;
    is404: boolean;
    routePattern?: string;
}

export function resolveAuditContext(context: AuditContext) {
    const { applicationId, routePattern } = context;
    const endpoint =
        !context.is404 && routePattern && routePattern.length <= 256 ? routePattern : '*';

    return {
        requestId: context.requestId,
        applicationId:
            applicationId &&
            applicationId !== AUTHENTICATION_ADMIN_IDENTITY &&
            ApplicationId.isValid(applicationId)
                ? applicationId
                : null,
        method: context.method.toUpperCase(),
        endpoint,
    };
}
