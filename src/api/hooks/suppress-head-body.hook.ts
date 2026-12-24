import type { onSendAsyncHookHandler } from 'fastify';

/**
 * Fastify strips bodies only from the HEAD routes it derives from GET routes. Custom HEAD routes
 * use this hook to drop every payload while keeping the Content-Length it would have had.
 */
export const suppressHeadBodyHook: onSendAsyncHookHandler = async function suppressHeadBodyHook(
    _request,
    reply,
    payload
) {
    if (
        !reply.hasHeader('Content-Length') &&
        (typeof payload === 'string' || Buffer.isBuffer(payload))
    ) {
        reply.header('Content-Length', Buffer.byteLength(payload).toString());
    }
    return null;
};
