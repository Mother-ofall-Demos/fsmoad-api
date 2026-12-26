import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';

import type { ParsedUpload } from '../../../../src/domain/schemas/storage-engine/simple-file-upload.schema.ts';

export function createUploadParserFixture(
    register: (app: FastifyInstance) => void,
    route: string,
    serialize: (body: ParsedUpload) => unknown,
    options: FastifyServerOptions = {}
) {
    const app = Fastify(options);
    register(app);
    app.post<{ Body: ParsedUpload }>(route, async ({ body }) => serialize(body));
    return app;
}
