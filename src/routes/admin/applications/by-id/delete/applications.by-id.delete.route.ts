import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../api/shared/respond.ts';
import type { AdminActionDeleteApplicationByIdCommand } from '../../../../../application/use-cases/applications/admin-action-delete-application-by-id/admin-action-delete-application-by-id.command.ts';
import { apiErrorSchema } from '../../../../../schemas/error.schema.ts';
import {
    DeleteApplicationByIdNoContentResponse,
    DeleteApplicationByIdPathParametersSchema,
} from './applications.by-id.delete.schema.ts';

const deleteApplicationByIdRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'DELETE',
        url: '/:applicationId',
        prefixTrailingSlash: 'no-slash',
        config: {
            rateLimit: false,
        },
        schema: {
            action: 'Mark an application as deleted',
            description:
                'Mark an application as deleted while retaining its record. Requires an administrator bearer token.',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.APPLICATIONS],
            params: DeleteApplicationByIdPathParametersSchema,
            response: {
                204: DeleteApplicationByIdNoContentResponse,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const adminActionDeleteApplicationByIdHandler = request.diScope.resolve(
                'adminActionDeleteApplicationByIdHandler'
            );

            const command: AdminActionDeleteApplicationByIdCommand = {
                applicationId: request.params.applicationId,
            };

            const result = await adminActionDeleteApplicationByIdHandler.execute(command);

            return replyFromResult({
                reply,
                result,
                failureMap: {
                    application_not_found: {
                        body: { error: true, message: 'Application not found' },
                        statusCode: 404,
                    },
                },
                successStatusCode: 204,
                mapSuccess: (value) => value,
            });
        },
    });
};

export default deleteApplicationByIdRoute;
