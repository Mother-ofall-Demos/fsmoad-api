import cors from '@fastify/cors';
import fp from 'fastify-plugin';

import { SUPPORTED_FASTIFY_VERSIONS } from '../../api/shared/fastify-versions.ts';
import { PLUGIN_NAMES } from '../../api/shared/plugin-names.ts';
import { APPLICATION_TOKEN_AUTHENTICATION_HEADER } from '../../domain/constants/authentication.constants.ts';
import {
    FILE_CONTENT_EMBEDDED_HEADERS,
    FILE_CONTENT_FSMOAD_HEADERS,
    FILE_CONTENT_RANGE_HEADER,
} from '../../domain/constants/storage-engine/file-content.constants.ts';
import { SIMPLE_UPLOAD_HEADERS } from '../../domain/constants/storage-engine/simple-file-upload.constants.ts';
import { UPLOAD_COMMITTED_OFFSET_HEADERS } from '../../domain/constants/upload-session.constants.ts';

export default fp(
    async function corsPlugin(app) {
        const origins = app.environment.CORS_ORIGINS.split(',')
            .map((origin) => origin.trim())
            .filter(Boolean);

        // Exact origins avoid reflection/regex pitfalls; '*' is an explicit public-file deployment choice.
        for (const origin of origins) {
            if (origin !== '*' && new URL(origin).origin !== origin) {
                throw new Error(`CORS origin must be an exact URL origin: ${origin}`);
            }
        }
        if (origins.includes('*') && origins.length !== 1) {
            throw new Error('CORS_ORIGINS must contain either * or a list of exact origins.');
        }

        await app.register(cors, {
            origin: origins.includes('*') ? '*' : origins.length > 0 && origins,
            // Token clients send credentials in headers; this service has no cookie-based sessions.
            credentials: false,
            methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
            allowedHeaders: [
                'Authorization',
                APPLICATION_TOKEN_AUTHENTICATION_HEADER,
                'Content-Type',
                UPLOAD_COMMITTED_OFFSET_HEADERS.UPLOAD_COMMITTED_OFFSET,
                ...Object.values(SIMPLE_UPLOAD_HEADERS),
                FILE_CONTENT_RANGE_HEADER,
                'If-Match',
                'If-None-Match',
                'If-Modified-Since',
                'If-Unmodified-Since',
            ],
            // Browsers need these headers for filenames, caching, partial downloads, and retry decisions.
            exposedHeaders: [
                'Content-Disposition',
                'Content-Length',
                'Content-Range',
                'Accept-Ranges',
                'ETag',
                'Last-Modified',
                'X-Request-Id',
                'Retry-After',
                ...Object.values(FILE_CONTENT_EMBEDDED_HEADERS),
                ...Object.values(FILE_CONTENT_FSMOAD_HEADERS),
                ...Object.values(UPLOAD_COMMITTED_OFFSET_HEADERS),
            ],
            maxAge: 600,
        });
    },
    {
        name: PLUGIN_NAMES.CORS,
        fastify: SUPPORTED_FASTIFY_VERSIONS,
        dependencies: [PLUGIN_NAMES.ENVIRONMENT],
    }
);
