import type { RequestLog } from '../../../domain/entities/auditing/request/log.entity.ts';
import {
    type RequestLogDTOData,
    RequestLogDTOSchema,
} from '../../../domain/schemas/auditing/request.schema.ts';
import { toApplicationDTO } from '../application/application.dto.ts';

export type RequestLogDTO = RequestLogDTOData;

export function toRequestLogDTO(log: RequestLog): RequestLogDTO {
    return RequestLogDTOSchema.parse({
        id: log.id.value,
        requestId: log.requestId.value,
        method: log.method.value,
        action: log.action.value,
        endpoint: log.endpoint.value,
        details: {
            actualEndpoint: log.details.actualEndpoint,
            pathParams: log.details.pathParams,
            queryParams: log.details.queryParams,
            body: log.details.body,
        },
        application: log.application === null ? null : toApplicationDTO(log.application),
        timestamp: log.timestamp.toISOString(),
    });
}
