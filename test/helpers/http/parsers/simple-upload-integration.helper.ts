import { registerSimpleUploadParser } from '../../../../src/api/parsers/simple-upload.parser.ts';
import { createMultipartFieldPart, createMultipartFilePart } from './multipart-upload.helper.ts';
import { createUploadParserFixture } from './upload-parser.helper.ts';

const boundary = 'simple-upload-test';

export function createSimpleUploadMultipartBody(fileSize: number): Buffer {
    const fields = {
        workspaceId: '550e8400-e29b-41d4-a716-446655440000',
        name: 'sample',
        namespace: 'documents',
    };
    return Buffer.concat([
        ...Object.entries(fields).map(([name, value]) =>
            createMultipartFieldPart(name, value, boundary)
        ),
        createMultipartFilePart(Buffer.alloc(fileSize), 'file', {
            partBoundary: boundary,
            filename: 'sample.bin',
        }),
        Buffer.from(`--${boundary}--\r\n`),
    ]);
}

export async function injectSimpleUploadMultipart(payload: Buffer, serverBodyLimit: number) {
    const app = createUploadParserFixture(
        registerSimpleUploadParser,
        '/upload',
        (body) => ({ sizeBytes: body.sizeBytes }),
        { bodyLimit: serverBodyLimit }
    );
    try {
        return await app.inject({
            method: 'POST',
            url: '/upload',
            headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
            payload,
        });
    } finally {
        await app.close();
    }
}
