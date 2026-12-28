import { FileContentResponseHeadersSchema } from '../../../file-content-response-headers.schema.ts';

export {
    FileContentPathParametersSchema as HeadFileContentPathParametersSchema,
    FileContentQueryParametersSchema as HeadFileContentQueryParametersSchema,
} from '../files.by-id.content.schema.ts';

export const HeadFileContentResponseSchema = {
    description: 'The same file headers as GET, without a response body.',
    headers: {
        ...FileContentResponseHeadersSchema,
        'Accept-Ranges': { type: 'string', example: 'bytes' },
    },
};
