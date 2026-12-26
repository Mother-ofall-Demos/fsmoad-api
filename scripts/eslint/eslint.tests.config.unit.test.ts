import { describe, expect, test } from 'vitest';

import { lintTestSource } from '../../test/helpers/tooling/lint-tests.helper.ts';

describe('test conventions', () => {
    test.each([
        "test('example', () => {});",
        "test.skip('example', () => {});",
        "test.todo('example');",
        "test.for([1])('example', () => {});",
        "it.each([1])('example', () => {});",
        "test.skipIf(true)('example', () => {});",
        "describe('unrelated', () => {}); test('example', () => {});",
    ])('rejects a test outside a describe block: %s', (code) => {
        // ARRANGE
        const messages = lintTestSource(`import { describe, test, it } from 'vitest'; ${code}`);
        // ACT
        const actual = messages.map(({ ruleId }) => ruleId);

        // ASSERT
        expect(actual).toEqual(['tests/require-describe']);
    });

    test.each([
        "describe('subject', () => { test('example', () => {}); });",
        "describe('subject', () => { describe('nested', () => { it('example', () => {}); }); });",
        "describe.skip('subject', () => { test.skip('example', () => {}); });",
        "describe.each([1])('subject', () => { test.each([1])('example', () => {}); });",
        "suite('subject', () => { test.todo('example'); });",
    ])('accepts nested suites and parameterized tests: %s', (code) => {
        // ARRANGE
        // ACT
        const actual = lintTestSource(
            `import { describe, suite, test, it } from 'vitest'; ${code}`
        );

        // ASSERT
        expect(actual).toEqual([]);
    });

    test('checks aliased and namespace imports', () => {
        // ARRANGE
        // ACT
        const actual = lintTestSource(
            "import { test as check } from 'vitest'; check('example', () => {});"
        );

        // ASSERT
        expect(actual).toMatchObject([{ ruleId: 'tests/require-describe' }]);
        expect(
            lintTestSource("import * as v from 'vitest'; v.test('example', () => {});")
        ).toMatchObject([{ ruleId: 'tests/require-describe' }]);
        expect(
            lintTestSource(
                "import * as v from 'vitest'; v.describe('subject', () => { v.test('example', () => {}); });"
            )
        ).toEqual([]);
    });

    test('keeps file-specific suites beside their source, including JavaScript tooling', () => {
        // ARRANGE
        // ACT
        const actual = lintTestSource('', 'src/domain/value-objects/id.vo.unit.test.ts');

        // ASSERT
        expect(actual).toEqual([]);
        expect(
            lintTestSource('', 'scripts/eslint/eslint.architecture.config.integration.test.ts')
        ).toEqual([]);
        expect(lintTestSource('', 'test/unit/domain/id.unit.test.ts')).toMatchObject([
            { ruleId: 'tests/colocated-test' },
        ]);
        expect(
            lintTestSource('', 'src/domain/value-objects/missing.vo.unit.test.ts')
        ).toMatchObject([{ ruleId: 'tests/colocated-test' }]);
    });

    test('permits API and cross-component integration suites in their shared roots', () => {
        // ARRANGE
        // ACT
        const actual = lintTestSource('', 'test/api/routes/health.api.test.ts');

        // ASSERT
        expect(actual).toEqual([]);
        expect(
            lintTestSource(
                '',
                'test/integration/infrastructure/db/postgres/applications.integration.test.ts'
            )
        ).toEqual([]);
    });

    test('requires a matching unit suite for every value object and entity', () => {
        // ARRANGE
        // ACT
        const actual = lintTestSource('export class Id {}', 'src/domain/value-objects/id.vo.ts');

        // ASSERT
        expect(actual).toEqual([]);
        expect(
            lintTestSource(
                'export class Application {}',
                'src/domain/entities/application/application.entity.ts'
            )
        ).toEqual([]);
        expect(
            lintTestSource('export class Missing {}', 'src/domain/value-objects/missing.vo.ts')
        ).toMatchObject([{ ruleId: 'tests/require-unit-test' }]);
        expect(
            lintTestSource('export class Missing {}', 'src/domain/entities/missing.entity.ts')
        ).toMatchObject([{ ruleId: 'tests/require-unit-test' }]);
    });
});
