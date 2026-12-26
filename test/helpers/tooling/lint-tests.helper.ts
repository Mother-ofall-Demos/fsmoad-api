import path from 'node:path';

import { Linter } from 'eslint';

import { createTestConfig } from '../../../scripts/eslint/eslint.tests.config.js';

const projectRoot = path.resolve(import.meta.dirname, '../../..');

const linter = new Linter({ cwd: projectRoot });

export function lintTestSource(
    code: string,
    filename = 'src/domain/value-objects/id.vo.unit.test.ts'
) {
    return linter.verify(code, createTestConfig(), { filename });
}
