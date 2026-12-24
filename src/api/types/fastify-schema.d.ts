import 'fastify';

declare module 'fastify' {
    interface FastifySchema {
        /** Description of the endpoint action for request audit logs. */
        action?: string;
    }
}
