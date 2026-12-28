import { IdSchema } from '../../../domain/schemas/id.schema.ts';
import type { CreateRequestLogCommand } from '../../use-cases/auditing/create-request-log/create-request-log.command.ts';
import { type AuditContext, resolveAuditContext } from './audit-context.ts';

export interface RequestAuditContext extends AuditContext {
    action?: string;
    params?: unknown;
    query?: unknown;
}

function operationalFields(value: unknown, keys: string[], valid: (field: string) => boolean) {
    if (!value || typeof value !== 'object') return null;
    const selected: Record<string, string> = {};
    for (const key of keys) {
        const field = Object.getOwnPropertyDescriptor(value, key)?.value;
        if (typeof field === 'string' && field.length <= 36 && valid(field)) selected[key] = field;
    }
    return Object.keys(selected).length > 0 ? selected : null;
}

export const RequestAuditDecision = {
    fromRequest(context: RequestAuditContext): CreateRequestLogCommand {
        const target = resolveAuditContext(context);
        return {
            ...target,
            action: (context.action?.trim() || `${target.method} ${target.endpoint}`).slice(0, 256),
            details: {
                actualEndpoint: target.endpoint,
                pathParams: operationalFields(
                    context.params,
                    ['workspaceId', 'fileId', 'uploadId'],
                    (value) => IdSchema.safeParse(value).success
                ),
                queryParams: operationalFields(context.query, ['page', 'limit'], (value) =>
                    /^[1-9]\d{0,8}$/.test(value)
                ),
                body: null,
            },
        };
    },
};
