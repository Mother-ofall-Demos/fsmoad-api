import { registerFilePartUploadParser } from '../../../../src/api/parsers/file-part-upload.parser.ts';
import { createUploadParserFixture } from './upload-parser.helper.ts';

export function createFilePartUploadParserFixture() {
    return createUploadParserFixture(registerFilePartUploadParser, '/part', (body) => ({
        bytes: [...body.buffer],
        sizeBytes: body.sizeBytes,
    }));
}
