import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { expect } from 'vitest';

import { toFileDTO } from '../../../src/application/dtos/file/file.dto.ts';
import type { Application } from '../../../src/domain/entities/application/application.entity.ts';
import type { File } from '../../../src/domain/entities/file/file.entity.ts';
import { createApplicationToken } from '../factories/application-token.helper.ts';

export function toFileResponse(file: File) {
    return {
        ...toFileDTO(file),
        createdAt: file.createdAt.toISOString(),
        updatedAt: file.updatedAt.toISOString(),
        deletedAt: file.deletedAt?.toISOString() ?? null,
        retentionUntil: file.retentionUntil?.toISOString() ?? null,
        purgedAt: file.purgedAt?.toISOString() ?? null,
    };
}

export function paginatedResponse(data: unknown[]) {
    return {
        data,
        pagination: {
            page: 1,
            limit: 20,
            totalPages: data.length === 0 ? 0 : 1,
            totalRecords: data.length,
            hasNext: false,
            hasPrevious: false,
        },
    };
}

export function expectApiBody(response: LightMyRequestResponse, body: unknown) {
    if (typeof body === 'string') {
        expect(response.body).toBe(body);
    } else if (Buffer.isBuffer(body)) {
        expect(response.rawPayload).toEqual(body);
    } else {
        expect(response.headers['content-type']).toContain('application/json');
        expect(response.json()).toEqual(body);
    }
}

export function expectFileContentHeaders(
    response: LightMyRequestResponse,
    file: Pick<File, 'name' | 'mimeType' | 'extension'>,
    size: number,
    overrides: { mimeType?: string; extension?: string } = {}
) {
    const extension = overrides.extension ?? file.extension.value;
    const mimeType = overrides.mimeType ?? file.mimeType.value;
    const fullName = file.name.value + (extension ? `.${extension}` : '');
    expect(response.headers).toMatchObject({
        'content-type': mimeType,
        'content-length': String(size),
        'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(fullName)}`,
        'x-content-type-options': 'nosniff',
        'cache-control': 'private, no-store',
        'x-fsmoad-file-mime-type': mimeType,
        'x-fsmoad-file-name': file.name.value,
        'x-fsmoad-full-file-name': fullName,
        ...(extension ? { 'x-fsmoad-file-extension': extension } : {}),
    });
}

export function expectApiErrorBody(
    response: LightMyRequestResponse,
    statusCode: number,
    error: string,
    message = error
) {
    expect(response.json()).toEqual({
        statusCode,
        error,
        message,
        requestId: response.headers['x-request-id'],
    });
}

/** Generate and persist real credentials for authorization checks through the API stack. */
export async function createApplicationTokenHeaders(
    app: FastifyInstance,
    applicationId: Application['id'],
    options: { id?: string; expiresAt?: Date | null; revokedAt?: Date | null } = {}
) {
    const dependencies = app.diContainer.cradle;
    const credential = dependencies.applicationTokenService.generate();
    await dependencies.applicationTokensRepository.insert(
        applicationId,
        createApplicationToken({
            ...(options.id === undefined ? {} : { id: options.id }),
            applicationId: applicationId.value,
            keyPrefix: credential.keyPrefix,
            keyHash: credential.keyHash,
            expiresAt:
                options.expiresAt === undefined
                    ? new Date(Date.now() + 86_400_000)
                    : options.expiresAt,
            revokedAt: options.revokedAt ?? null,
        })
    );
    return { authorization: `Bearer ${credential.token}` };
}

/** Seed live accounting in the private test database while upload accounting has no public API. */
export async function setApplicationAccounting(
    app: FastifyInstance,
    applicationId: Application['id'],
    accounting: { usedBytes: bigint; reservedBytes: bigint }
): Promise<void> {
    await app.diContainer.cradle.applicationModel.update(
        {
            usedBytes: accounting.usedBytes.toString(),
            reservedBytes: accounting.reservedBytes.toString(),
        },
        { where: { id: applicationId.value }, silent: true }
    );
}
