import path from 'node:path';
import { fileURLToPath } from 'node:url';

import type { FastifyServerOptions } from 'fastify';

import { MAX_PATH_PARAMETER_LENGTH } from '../domain/constants/api.constants.ts';
import { APPLICATION_TOKEN_AUTHENTICATION_HEADER } from '../domain/constants/authentication.constants.ts';
import { RequestId } from '../domain/value-objects/request-id.vo.ts';
import { AccessLogController } from './access-log-controller.ts';

export class ServerConfig {
    public readonly logger: Exclude<FastifyServerOptions['logger'], boolean | undefined>;
    public readonly routerOptions: {
        ignoreDuplicateSlashes: boolean;
        maxParamLength: number;
    };
    public readonly bodyLimit: number;
    public readonly requestTimeout: number;
    public readonly connectionTimeout: number;
    public readonly keepAliveTimeout: number;
    public readonly maxRequestsPerSocket: number;
    public readonly trustProxy: boolean | string[];
    public readonly disableRequestLogging: boolean;
    public readonly pluginTimeout: number;
    public readonly requestIdHeader: false;
    public readonly requestIdLogLabel: string;
    public readonly genReqId: NonNullable<FastifyServerOptions['genReqId']>;

    // Bootstrap supplies the validated environment snapshot also used by application plugins.
    constructor(environment: Record<string, unknown> = process.env) {
        const isProduction = environment.NODE_ENV === 'production';
        const consoleLevel = String(environment.LOG_LEVEL || 'info');
        const pretty = !isProduction && environment.NODE_ENV !== 'test';
        this.logger = {
            // Keep file access/success records even when the console threshold is higher.
            level: 'trace',
            transport: {
                targets: [
                    {
                        target: fileURLToPath(
                            new URL(
                                '../infrastructure/telemetry/file-log.transport.ts',
                                import.meta.url
                            )
                        ),
                        level: 'info',
                        options: {
                            directory: path.resolve(String(environment.LOG_DIRECTORY || 'logs')),
                        },
                    },
                    ...(consoleLevel === 'silent'
                        ? []
                        : [
                              {
                                  target: pretty ? 'pino-pretty' : 'pino/file',
                                  level: consoleLevel,
                                  options: pretty
                                      ? {
                                            colorize: true,
                                            translateTime: "UTC:yyyy-mm-dd'T'HH:MM:ss.l'Z'",
                                            ignore: 'pid,hostname',
                                            singleLine: true,
                                            errorLikeObjectKeys: ['err', 'error'],
                                        }
                                      : { destination: 1 },
                              },
                          ]),
                ],
            },
            // Credentials may arrive in headers or future signed URLs; exclude query strings from logs.
            redact: [
                'req.headers.authorization',
                `req.headers["${APPLICATION_TOKEN_AUTHENTICATION_HEADER}"]`,
                'req.headers.cookie',
                'res.headers["set-cookie"]',
            ],
            serializers: {
                req(request) {
                    return {
                        method: request.method,
                        url: request.is404 ? '*' : (request.routeOptions?.url ?? '*'),
                        remoteAddress: request.ip,
                    };
                },
            },
        };

        this.routerOptions = {
            // Preserve path spelling so future file/object keys are not silently normalized.
            ignoreDuplicateSlashes: false,
            maxParamLength: MAX_PATH_PARAMETER_LENGTH,
        };

        this.bodyLimit = Number(environment.SERVER_BODY_LIMIT ?? 10 * 1024 * 1024);
        // This bounds receiving an HTTP request, rather than the duration of a streaming response.
        this.requestTimeout = Number(environment.SERVER_REQUEST_TIMEOUT_MS ?? 120_000);
        this.connectionTimeout = 0;
        this.keepAliveTimeout = 72_000;
        this.maxRequestsPerSocket = isProduction ? 1000 : 0;

        // Production alone does not make forwarded IP headers trustworthy; configure proxy CIDRs explicitly.
        const proxies = String(environment.SERVER_TRUST_PROXY ?? '')
            .split(',')
            .map((proxy) => proxy.trim())
            .filter(Boolean);
        this.trustProxy = proxies.length > 0 ? proxies : false;
        this.disableRequestLogging = false;
        this.pluginTimeout = 10_000;

        // Ignore client-supplied request IDs to keep correlation IDs server-controlled.
        this.requestIdHeader = false;
        this.requestIdLogLabel = 'requestId';

        // follow the domain contract for generating request IDs
        this.genReqId = () => RequestId.generate().value;
    }

    public toFastifyOptions(): FastifyServerOptions {
        return {
            logger: this.logger,
            routerOptions: this.routerOptions,
            bodyLimit: this.bodyLimit,
            requestTimeout: this.requestTimeout,
            connectionTimeout: this.connectionTimeout,
            keepAliveTimeout: this.keepAliveTimeout,
            maxRequestsPerSocket: this.maxRequestsPerSocket,
            trustProxy: this.trustProxy,
            // Configure request logging through the current API instead of deprecated top-level options.
            logController: new AccessLogController({
                disableRequestLogging: this.disableRequestLogging,
                requestIdLogLabel: this.requestIdLogLabel,
            }),
            pluginTimeout: this.pluginTimeout,
            requestIdHeader: this.requestIdHeader,
            genReqId: this.genReqId,
        };
    }
}
