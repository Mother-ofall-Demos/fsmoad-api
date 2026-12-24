// ADR-001 §§3–4: keep the import policy separate so its layer ownership and exceptions are reviewable.
const sourceFiles = ['src/**/*.{js,mjs,cjs,ts,mts,cts}'];
const sql = {
    regex: '^(?:pg(?:[-/]|$)|postgres(?:/|$)|sequelize(?:[-/]|$)|@sequelize/|(?:node:)?sqlite(?:/|$))',
    message:
        'SQL clients belong to DB adapters/bootstrap; the advisory-lock connection belongs to infrastructure/db behind an injected WriterGuard.',
};
const http = {
    regex: '^(?:fastify(?:[-/]|$)|@fastify/|(?:node:)?(?:http|https|http2)(?:/|$))',
    message: 'HTTP and Fastify types belong to the API boundary.',
};
const filesystem = {
    regex: '^(?:(?:node:)?(?:fs|path)(?:/|$)|(?:fs-extra|graceful-fs)(?:/|$))',
    message: 'Use injected ports; physical object paths and I/O belong to the storage adapter.',
};
const staticFiles = {
    regex: '^(?:@fastify/(?:static|send)|fastify-static)(?:/|$)',
    message: 'Serve objects through application use cases, not static-file exposure.',
};

// Keep edges visible to the resolver, including type-only dependencies; computed loaders require redesign/review.
const visibleImports = [
    {
        selector: 'ImportExpression[source.type!="Literal"]',
        message: 'Use a literal import specifier so architecture checks can resolve it.',
    },
    {
        selector: 'TSImportType',
        message: 'Use an explicit import type declaration so type dependencies are checked.',
    },
    {
        selector: 'TSImportEqualsDeclaration',
        message: 'Use an ESM import declaration so dependency edges are checked.',
    },
    {
        selector: 'CallExpression[callee.name="require"]',
        message: 'Use ESM imports in production modules so dependency edges are checked.',
    },
];

function packageRules(patterns, paths = [], allowEnvironment = false) {
    const environmentImports = ['process', 'node:process'].map((name) => ({
        name,
        importNames: ['env', 'default'],
        message:
            'Import environment values only in config/bootstrap and inject validated options elsewhere.',
    }));
    const dynamicPatterns = allowEnvironment
        ? patterns
        : [...patterns, { regex: '^(?:node:)?process$', message: environmentImports[0].message }];
    return {
        // Do not allow type-only imports to bypass package restrictions (except the explicit stream port type).
        'no-restricted-imports': [
            'error',
            { patterns, paths: [...paths, ...(allowEnvironment ? [] : environmentImports)] },
        ],
        // no-restricted-imports covers declarations/re-exports; check literal dynamic imports as well.
        'no-restricted-syntax': [
            'error',
            ...visibleImports,
            ...dynamicPatterns.map(({ regex, message }) => {
                const escapedRegex = regex.replaceAll('/', String.raw`\/`);
                return { selector: `ImportExpression[source.value=/${escapedRegex}/]`, message };
            }),
        ],
    };
}

export function createArchitectureConfig(basePath) {
    return [
        {
            files: sourceFiles,
            rules: {
                // DEP-08: inspect the complete internal runtime graph, without traversing vendor internals.
                'import/no-cycle': ['error', { ignoreExternal: true, commonjs: true }],
                'import/no-self-import': 'error',
                // §9: unresolved edges must fail rather than silently disappearing from the import graph.
                'import/no-unresolved': ['error', { commonjs: true, caseSensitive: true }],
                ...packageRules([]),
                // Resolve paths before applying zones so relative spellings, aliases and type imports agree.
                'import/no-restricted-paths': [
                    'error',
                    {
                        basePath,
                        zones: [
                            {
                                target: './src/domain',
                                from: '.',
                                // Zod implements domain validation; other external dependencies remain restricted.
                                except: ['./src/domain', './node_modules/zod'],
                                message:
                                    'Domain may depend on domain, Zod, and permitted Node builtins; stream imports must be type-only.',
                            },
                            {
                                target: './src/application',
                                from: './src',
                                except: ['./domain', './application'],
                                message:
                                    'Use cases depend on domain ports and other use cases, never config, bootstrap or adapters.',
                            },
                            {
                                target: ['./src/api', './src/routes', './src/schemas'],
                                from: './src',
                                except: [
                                    './api',
                                    './routes',
                                    './schemas',
                                    './application',
                                    './domain',
                                ],
                                message:
                                    'HTTP code calls application services; it must not import concrete adapters or bootstrap.',
                            },
                            {
                                target: './src/workers',
                                from: './src',
                                except: ['./workers', './application', './domain'],
                                message:
                                    'Workers invoke application services instead of bypassing lifecycle policies.',
                            },
                            {
                                target: './src/infrastructure/storage/local',
                                from: './src',
                                except: ['./infrastructure/storage/local', './domain'],
                                message:
                                    'The local engine depends only on its own implementation and domain contracts.',
                            },
                            {
                                target: './src/infrastructure/db',
                                from: './src',
                                except: ['./infrastructure/db', './domain'],
                                message:
                                    'DB adapters must not orchestrate application services, HTTP or physical storage.',
                            },
                            {
                                target: './src/infrastructure/runtime',
                                from: './src',
                                except: ['./infrastructure/runtime', './domain'],
                                message:
                                    'Runtime guards are independent of routes, use cases and general-purpose repositories.',
                            },
                            {
                                target: './src/infrastructure/telemetry',
                                from: './src',
                                except: ['./infrastructure/telemetry', './config', './domain'],
                                message:
                                    'Telemetry must not orchestrate business operations or persistence adapters.',
                            },
                            {
                                target: './src/config',
                                from: './src',
                                except: ['./config', './domain'],
                                message:
                                    'Configuration must not import use cases or concrete adapters.',
                            },
                            {
                                target: './src/cli',
                                from: './src',
                                except: ['./cli', './bootstrap'],
                                message:
                                    'CLI entry points invoke bootstrap operations instead of importing services or repositories directly.',
                            },
                            {
                                // Also protect existing entry points/plugins and future helper folders from adapter backdoors.
                                target: ['./src/*.*', './src/!(bootstrap|infrastructure)/**/*'],
                                from: './src/infrastructure',
                                message:
                                    'Only src/bootstrap may import concrete adapters from outside infrastructure.',
                            },
                        ],
                    },
                ],
            },
        },
        {
            files: sourceFiles,
            ignores: ['src/bootstrap/**', 'src/config/**'],
            rules: {
                // Supplementary ADR lint: deployment values must enter other layers through injected options.
                'no-restricted-properties': [
                    'error',
                    {
                        object: 'process',
                        property: 'env',
                        message:
                            'Read process.env only in config/bootstrap and inject validated values elsewhere.',
                    },
                ],
            },
        },
        {
            files: sourceFiles,
            // Bootstrap wires adapters; infrastructure/db owns SQL and the advisory-lock connection behind WriterGuard.
            ignores: ['src/bootstrap/**', 'src/infrastructure/db/**'],
            rules: packageRules([sql]),
        },
        {
            files: ['src/{application,workers}/**/*.{js,mjs,cjs,ts,mts,cts}'],
            rules: packageRules([sql, http, filesystem]),
        },
        {
            files: ['src/{api,routes,schemas}/**/*.{js,mjs,cjs,ts,mts,cts}'],
            rules: packageRules([sql, filesystem, staticFiles]),
        },
        {
            files: [
                'src/infrastructure/storage/local/**/*.{js,mjs,cjs,ts,mts,cts}',
                'src/cli/**/*.{js,mjs,cjs,ts,mts,cts}',
            ],
            rules: packageRules([sql, http]),
        },
        {
            files: ['src/infrastructure/db/**/*.{js,mjs,cjs,ts,mts,cts}'],
            rules: packageRules([http]),
        },
        {
            // Deployment configuration and composition are the only permitted environment readers.
            files: ['src/config/**/*.{js,mjs,cjs,ts,mts,cts}'],
            rules: packageRules([sql], [], true),
        },
        {
            files: ['src/bootstrap/**/*.{js,mjs,cjs,ts,mts,cts}'],
            rules: packageRules([], [], true),
        },
        {
            files: ['src/domain/**/*.{js,mjs,cjs,ts,mts,cts}'],
            rules: {
                // Restrict specific I/O dependencies instead of banning every Node builtin.
                // Readable remains type-only in domain port contracts.
                ...packageRules([
                    sql,
                    http,
                    filesystem,
                    {
                        regex: '^(?:node:)?stream(?:/|$)',
                        allowTypeImports: true,
                        message:
                            'Stream dependencies in domain must use static import type declarations.',
                    },
                ]),
            },
        },
    ].map((config) => ({
        ...config,
        // Colocated tests exercise adapters and wiring without becoming production dependencies.
        ignores: [...(config.ignores ?? []), '**/*.test.*'],
    }));
}
