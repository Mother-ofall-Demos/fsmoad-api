import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import eslintConfigPrettier from 'eslint-config-prettier/flat';
import importPlugin from 'eslint-plugin-import';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import sonarJs from 'eslint-plugin-sonarjs';
import eslintPluginUnicorn from 'eslint-plugin-unicorn';
import globals from 'globals';
import { configs as typeScriptConfigs } from 'typescript-eslint';

import { createArchitectureConfig } from './scripts/eslint/eslint.architecture.config.js';
import { createTestConfig } from './scripts/eslint/eslint.tests.config.js';

// Share the existing underscore opt-out convention between JavaScript and TypeScript checks.
const unusedVariableOptions = {
    args: 'all',
    argsIgnorePattern: '^_',
    caughtErrors: 'all',
    caughtErrorsIgnorePattern: '^_',
    destructuredArrayIgnorePattern: '^_',
    varsIgnorePattern: '^_',
    ignoreRestSiblings: true,
};

export default defineConfig([
    {
        ignores: ['docs/**/*', '**/{build,coverage,dist,generated,.nx,.turbo}', '**/*.generated.*'],
    },
    {
        files: ['scripts/publish-public.mjs'],
        extends: [js.configs.recommended],
        languageOptions: { globals: globals.nodeBuiltin },
    },
    {
        // Cover every production extension without applying ESM presets to the existing Sequelize CJS options file.
        files: ['**/*.{js,ts}', 'src/**/*.{mjs,cjs,mts,cts}'],
        extends: [
            js.configs.recommended,
            importPlugin.flatConfigs.recommended,
            eslintPluginUnicorn.configs.recommended,
            sonarJs.configs.recommended,
        ],
        plugins: {
            'simple-import-sort': simpleImportSort,
        },
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            // This Node ESM API has neither browser globals nor CommonJS require/module globals.
            globals: globals.nodeBuiltin,
        },
        linterOptions: {
            // Fail on obsolete eslint-disable comments so they do not hide changes in rule coverage.
            reportUnusedDisableDirectives: 'error',
        },
        rules: {
            // Repository lookups and nullable database columns follow Sequelize's null contract.
            'unicorn/no-null': 'off',
            // Keep the application's dbTransaction naming consistent across ports and adapters.
            'unicorn/prevent-abbreviations': ['error', { allowList: { db: true, Db: true } }],
            'no-console': ['warn', { allow: ['error'] }],
            // JavaScript uses ESLint's native check; TypeScript replaces it in its scoped block below.
            'no-unused-vars': ['error', unusedVariableOptions],
            camelcase: 'off',

            'simple-import-sort/imports': 'error',
            'simple-import-sort/exports': 'error',
            'import/first': 'error',
            'import/newline-after-import': 'error',
            'import/no-duplicates': 'error',
            'import/no-nodejs-modules': 'off',
        },
        settings: {
            // The TypeScript resolver also handles ESM package export maps in JavaScript imports.
            'import/resolver': {
                typescript: true,
                node: true,
            },
        },
    },
    // Scope TypeScript parsing and import rules so JavaScript keeps its native parser and export checks.
    {
        files: ['**/*.ts', 'src/**/*.{mts,cts}'],
        // Syntax-only presets avoid requiring a type-aware lint program for configuration and fixture files.
        extends: [
            typeScriptConfigs.recommended,
            typeScriptConfigs.stylistic,
            importPlugin.flatConfigs.typescript,
        ],
        rules: {
            // The TypeScript-aware check understands type references and avoids duplicate reports.
            'no-unused-vars': 'off',
            '@typescript-eslint/no-unused-vars': ['error', unusedVariableOptions],
            '@typescript-eslint/no-empty-object-type': 'off',
        },
    },
    // ADR-001 architecture checks apply to production source, including future modules in its proposed layout.
    ...createArchitectureConfig(import.meta.dirname),
    ...createTestConfig(),
    {
        files: ['benchmarks/k6/lib/**/*.js', 'benchmarks/k6/scenarios/**/*.js'],
        languageOptions: { globals: { __ENV: 'readonly' } },
        rules: {
            // These modules are provided by the k6 runtime, rather than npm.
            'import/no-unresolved': ['error', { ignore: ['^k6(?:/|$)'] }],
            'unicorn/prevent-abbreviations': ['error', { allowList: { env: true } }],
        },
    },
    {
        files: ['benchmarks/k6/scenarios/**/*.js'],
        rules: {
            // Endpoint filenames intentionally encode uppercase role, category and method.
            'unicorn/filename-case': 'off',
        },
    },
    // Disable formatting rules after every preset so ESLint cannot conflict with Prettier.
    eslintConfigPrettier,
]);
