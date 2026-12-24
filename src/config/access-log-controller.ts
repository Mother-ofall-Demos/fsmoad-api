import {
    type FastifyBaseLogger,
    type FastifyInstance,
    type FastifyReply,
    type FastifyRequest,
    LogController,
} from 'fastify';

/** Tag HTTP lifecycle records separately from application and storage diagnostics. */
export class AccessLogController extends LogController {
    override incomingRequest(request: FastifyRequest, _reply: FastifyReply): void {
        if (this.isLogDisabled(request)) return;
        request.log.info({ category: 'access', req: request }, 'incoming request');
    }

    override requestCompleted(
        error: Error | null | undefined,
        request: FastifyRequest,
        reply: FastifyReply
    ): void {
        if (this.isLogDisabled(request)) return;
        const fields = {
            category: 'access',
            req: request,
            res: reply,
            responseTime: reply.elapsedTime,
        };
        if (error) {
            request.log.error({ ...fields, err: error }, 'request errored');
        } else {
            request.log.info(fields, 'request completed');
        }
    }

    override serviceUnavailable(logger: FastifyBaseLogger, _server: FastifyInstance): void {
        logger.info(
            { category: 'access', res: { statusCode: 503 } },
            'request aborted - refusing to accept new requests as server is closing'
        );
    }
}
