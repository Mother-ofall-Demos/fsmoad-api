import { JsonSchema, type JsonType } from '../../../domain/schemas/json.schema.ts';
import type { CreateRequestLogCommand } from '../../use-cases/auditing/create-request-log/create-request-log.command.ts';
import { type AuditContext, resolveAuditContext } from './audit-context.ts';
import { redactSensitiveFields } from './redact-sensitive-fields.ts';

export interface RequestAuditContext extends AuditContext {
    action?: string;
    params?: unknown;
    query?: unknown;
    body?: unknown;
}

function normalizeMetadata(value: unknown): JsonType {
    try {
        // Upload buffers/streams and other non-JSON values must never be serialized into audit rows.
        const parsed = JsonSchema.catch(null).parse(value);
        if (
            parsed !== null &&
            !Array.isArray(parsed) &&
            typeof parsed === 'object' &&
            Object.keys(parsed).length === 0
        ) {
            return null;
        }
        return redactSensitiveFields(parsed);
    } catch {
        return null;
    }
}

export const RequestAuditDecision = {
    fromRequest(context: RequestAuditContext): CreateRequestLogCommand {
        const { actualEndpoint, ...target } = resolveAuditContext(context);
        return {
            ...target,
            action: context.action?.trim() ? context.action : `${target.method} ${target.endpoint}`,
            details: {
                actualEndpoint,
                pathParams: normalizeMetadata(context.params),
                queryParams: normalizeMetadata(context.query),
                body: normalizeMetadata(context.body),
            },
        };
    },
};
