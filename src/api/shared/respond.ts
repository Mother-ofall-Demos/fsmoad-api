import type { FastifyReply } from 'fastify';

import type { Result } from '../../domain/shared/result.shared.ts';
import { createApiErrorResponse } from '../errors/error-response.ts';

export interface FailureResponseSpec {
    body: { error: true; message: string };
    statusCode: number;
    headers?: Record<string, string | string[]>;
}

type ResultFailureReason<TResult extends Result<unknown, string>> = TResult extends {
    ok: false;
    reason: infer E extends string;
}
    ? E
    : never;

type ResultSuccessValue<TResult extends Result<unknown, string>> = TResult extends {
    ok: true;
    value: infer T;
}
    ? T
    : never;

export interface ReplyFromResultParameters<TResult extends Result<unknown, string>, TSuccessBody> {
    failureMap: Record<ResultFailureReason<TResult>, FailureResponseSpec>;
    mapSuccess: (value: ResultSuccessValue<TResult>) => Promise<TSuccessBody> | TSuccessBody;
    reply: FastifyReply;
    result: TResult;
    successStatusCode?: number;
}

/** Exhaustive expected-failure mapping, preserving this API's standard error envelope. */
export async function replyFromResult<TResult extends Result<unknown, string>, TSuccessBody>({
    failureMap,
    mapSuccess,
    reply,
    result,
    successStatusCode = 200,
}: ReplyFromResultParameters<TResult, TSuccessBody>): Promise<FastifyReply> {
    if (!result.ok) {
        const failure = failureMap[result.reason as ResultFailureReason<TResult>];
        if (!failure) throw new Error('Unmapped use-case failure');
        const response = createApiErrorResponse(
            failure.statusCode,
            failure.body.message,
            reply.request.id
        );
        if (failure.headers) reply.headers(failure.headers);
        return reply.code(failure.statusCode).header('Cache-Control', 'no-store').send(response);
    }
    return reply
        .code(successStatusCode)
        .send(await mapSuccess(result.value as ResultSuccessValue<TResult>));
}
