import type { ResponseLog } from '../../../domain/entities/auditing/response/log.entity.ts';
import {
    type ResponseLogDTOData,
    ResponseLogDTOSchema,
} from '../../../domain/schemas/auditing/response.schema.ts';
import { toApplicationDTO } from '../application/application.dto.ts';
import { toFileDTO } from '../file/file.dto.ts';
import { toWorkspaceDTO } from '../workspace/workspace.dto.ts';

export type ResponseLogDTO = ResponseLogDTOData;

export function toResponseLogDTO(log: ResponseLog): ResponseLogDTO {
    return ResponseLogDTOSchema.parse({
        id: log.id.value,
        requestId: log.requestId.value,
        method: log.method.value,
        endpoint: log.endpoint.value,
        level: log.level.value,
        statusCode: log.statusCode.value,
        responseTime: log.responseTime.value,
        contentLength: log.contentLength.value.toString(),
        contentType: log.contentType.value,
        message: log.message.value,
        timestamp: log.timestamp.toISOString(),
        application: log.application === null ? null : toApplicationDTO(log.application),
        workspace: log.workspace === null ? null : toWorkspaceDTO(log.workspace),
        file: log.file === null ? null : toFileDTO(log.file),
    });
}
