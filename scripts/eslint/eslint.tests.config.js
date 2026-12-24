import { existsSync } from 'node:fs';
import path from 'node:path';

const testFiles = ['**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts}'];
const sourceExtensions = ['.ts', '.js', '.mts', '.mjs', '.cts', '.cjs'];
const builders = new Set(['each', 'for', 'skipIf', 'runIf']);

function vitestFunction(node, imports) {
    if (node.type === 'Identifier') return imports.get(node.name);
    if (node.type === 'CallExpression') return vitestFunction(node.callee, imports);
    if (node.type === 'TaggedTemplateExpression') return vitestFunction(node.tag, imports);
    if (node.type === 'MemberExpression') {
        const owner = vitestFunction(node.object, imports);
        const property = node.computed ? node.property.value : node.property.name;
        return owner === '*' ? property : owner;
    }
}

function isRegistration(node) {
    if (node.type !== 'CallExpression') return false;
    const callee = node.callee;
    let property;
    if (callee.type === 'MemberExpression') {
        property = callee.computed ? callee.property.value : callee.property.name;
    }
    return !builders.has(property);
}

const requireDescribe = {
    meta: {
        type: 'problem',
        schema: [],
        messages: { describe: 'Declare every test inside a describe block.' },
    },
    create(context) {
        const imports = new Map();
        return {
            ImportDeclaration(node) {
                if (node.source.value !== 'vitest') return;
                for (const specifier of node.specifiers) {
                    if (specifier.type === 'ImportSpecifier') {
                        imports.set(specifier.local.name, specifier.imported.name);
                    } else if (specifier.type === 'ImportNamespaceSpecifier') {
                        imports.set(specifier.local.name, '*');
                    }
                }
            },
            CallExpression(node) {
                if (
                    !isRegistration(node) ||
                    !['test', 'it'].includes(vitestFunction(node.callee, imports))
                )
                    return;
                for (let ancestor = node.parent; ancestor; ancestor = ancestor.parent) {
                    if (
                        ['ArrowFunctionExpression', 'FunctionExpression'].includes(ancestor.type) &&
                        ancestor.parent.type === 'CallExpression' &&
                        ['describe', 'suite'].includes(
                            vitestFunction(ancestor.parent.callee, imports)
                        ) &&
                        isRegistration(ancestor.parent)
                    )
                        return;
                }
                context.report({ node, messageId: 'describe' });
            },
        };
    },
};

const colocatedTest = {
    meta: {
        type: 'problem',
        schema: [],
        messages: {
            colocate: 'Place file-specific tests beside their source as <source>.<kind>.test.ts.',
        },
    },
    create(context) {
        return {
            Program(node) {
                const filename = context.filename;
                const relative = path.relative(context.cwd, filename).split(path.sep).join('/');
                // API suites and cross-component integration suites have dedicated shared roots.
                if (
                    (relative.startsWith('test/api/') && /\.api\.test\.[^.]+$/.test(relative)) ||
                    (relative.startsWith('test/integration/') &&
                        /\.integration\.test\.[^.]+$/.test(relative))
                )
                    return;
                const source = filename.replace(/\.(?:unit|integration)\.test\.[^.]+$/, '');
                if (
                    source === filename ||
                    !sourceExtensions.some((extension) => existsSync(source + extension))
                ) {
                    context.report({ node, messageId: 'colocate' });
                }
            },
        };
    },
};

const requireUnitTest = {
    meta: {
        type: 'problem',
        schema: [],
        messages: {
            unit: 'Every value object and entity must have a colocated .unit.test.ts file.',
        },
    },
    create(context) {
        return {
            Program(node) {
                const testFile = context.filename.replace(/\.ts$/, '.unit.test.ts');
                if (!existsSync(testFile)) context.report({ node, messageId: 'unit' });
            },
        };
    },
};

export function createTestConfig() {
    return [
        {
            plugins: {
                tests: {
                    rules: {
                        'require-describe': requireDescribe,
                        'colocated-test': colocatedTest,
                        'require-unit-test': requireUnitTest,
                    },
                },
            },
        },
        {
            files: testFiles,
            rules: { 'tests/require-describe': 'error', 'tests/colocated-test': 'error' },
        },
        {
            files: [
                'src/**/*.vo.ts',
                'src/**/*.entity.ts',
                'src/domain/shared/value-object.base.ts',
            ],
            rules: { 'tests/require-unit-test': 'error' },
        },
    ];
}
