import { registerSimpleUploadParser } from '../../../../src/api/parsers/simple-upload.parser.ts';
import { createUploadParserFixture } from './upload-parser.helper.ts';

export function createSimpleUploadParserFixture() {
    return createUploadParserFixture(registerSimpleUploadParser, '/upload', (body) => ({
        ...body,
        buffer: body.buffer.toString('hex'),
    }));
}
